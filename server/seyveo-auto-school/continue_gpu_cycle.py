#!/usr/bin/env python3
"""Resume the Pilot07 LoRA adapter on a reviewed dataset; evaluate before/after.

Default mode validates inputs only. --train requires a CUDA GPU and compatible
PyTorch, Transformers, PEFT, Accelerate, bitsandbytes and safetensors.
No uploads, no automatic model activation, no source archive modification.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import zipfile

from prepare_gpu_cycle import BASE, MAX_BYTES, key, load_prior
from review_gpu_cycle import digest

SYSTEM = ("Ты Сэйви, помощник SEYVEO. Отвечай естественно, грамотно и точно по-русски. "
          "Учитывай контекст, разговорную речь и опечатки. Не выдумывай факты, доступ "
          "и выполненные действия. Соблюдай формат запроса.")
MIN_NEW = 100

def read_zip(z, name):
    matches = [i for i in z.infolist() if i.filename == name]
    if len(matches) != 1 or matches[0].file_size > MAX_BYTES:
        raise ValueError("Invalid reviewed member: " + name)
    return z.read(matches[0])

def inspect(prior, reviewed, exam_path):
    old, legacy_exam, config = load_prior(prior)
    if config.get("r") != 8 or config.get("lora_alpha") != 16:
        raise ValueError("Unexpected Pilot07 adapter rank or alpha")
    with zipfile.ZipFile(reviewed) as z:
        manifest = json.loads(read_zip(z, "review-manifest.json"))
        train = [json.loads(x) for x in read_zip(z, "reviewed-training.jsonl").splitlines() if x.strip()]
    if (manifest.get("schema") != 1 or manifest.get("base") != BASE or
        manifest.get("source_adapter") != "Pilot07" or manifest.get("human_review_recorded") is not True or
        manifest.get("dataset_digest") != digest(train)):
        raise ValueError("Reviewed package does not match Pilot07 and its digest")
    replay_n, new_n = manifest.get("replay_rows"), manifest.get("approved_new")
    if type(replay_n) is not int or type(new_n) is not int or replay_n < 0 or new_n < 1 or replay_n + new_n != len(train):
        raise ValueError("Reviewed counts do not match dataset")
    decisions = manifest.get("decisions")
    if not isinstance(decisions, dict) or sum(isinstance(x, dict) and x.get("decision") == "approve" for x in decisions.values()) != new_n:
        raise ValueError("Review decisions do not match approved count")
    prior_pairs = {(key(x["q"]), key(x["a"])) for x in old}
    questions = set()
    rows = []
    for i, example in enumerate(train):
        p,c=example["prompt"],example["completion"]
        if len(p)!=1 or len(c)!=1 or p[0]["role"]!="user" or c[0]["role"]!="assistant":
            raise ValueError("Invalid message structure")
        q,a=p[0]["content"],c[0]["content"]
        if not isinstance(q,str) or not isinstance(a,str) or not q.strip() or not a.strip():
            raise ValueError("Empty example")
        normalized=key(q)
        if normalized in questions or normalized in legacy_exam:
            raise ValueError("Duplicate or legacy exam leakage")
        if i<replay_n and (normalized,key(a)) not in prior_pairs:
            raise ValueError("Historical row not present in the selected original archive")
        if i>=replay_n:
            # The review IDs hash the exact candidate (including its category).
            review_id=digest({"q":q,"a":a,"category":"school_experimental"})
            if decisions.get(review_id,{}).get("decision")!="approve":
                raise ValueError("New example is not bound to an approval")
        questions.add(normalized)
        rows.append((q,a))
    if exam_path.stat().st_size>MAX_BYTES:
        raise ValueError("Exam too large")
    exam=json.loads(exam_path.read_text(encoding="utf-8"))
    if exam.get("schema")!=1 or exam.get("dataset_digest")!=manifest["dataset_digest"]:
        raise ValueError("Exam belongs to a different dataset")
    cases=exam.get("cases")
    if not isinstance(cases,list) or not cases:
        raise ValueError("Missing exam cases")
    ids=set()
    for c in cases:
        if c["id"] in ids or c["grading"] not in ("exact","human") or key(c["question"]) in questions:
            raise ValueError("Duplicate exam ID or train/exam overlap")
        if not all(isinstance(c[k],str) and c[k].strip() for k in ("id","question","expected","topic")):
            raise ValueError("Malformed exam case")
        ids.add(c["id"])
        questions.add(key(c["question"]))
    if not any(c["grading"]=="exact" for c in cases) or not any(c["grading"]=="human" for c in cases):
        raise ValueError("Exam must include exact and human-graded tasks")
    return rows,cases,manifest

def compare(before, after):
    if [x["id"] for x in before] != [x["id"] for x in after]:
        raise ValueError("Exam case order changed")
    result={"exact_total":0,"before_correct":0,"after_correct":0,"regressions":[],"improvements":[],"human_pending":0}
    for a,b in zip(before,after):
        if a["passed"] is None and b["passed"] is None:
            result["human_pending"]+=1
            continue
        if type(a["passed"]) is not bool or type(b["passed"]) is not bool:
            raise ValueError("Inconsistent grade type")
        result["exact_total"]+=1
        result["before_correct"]+=int(a["passed"])
        result["after_correct"]+=int(b["passed"])
        if a["passed"] and not b["passed"]:
            result["regressions"].append(a["id"])
        if b["passed"] and not a["passed"]:
            result["improvements"].append(a["id"])
    result["release_approved"]=False
    return result

def write_json(path,value):
    temp=path.with_suffix(".tmp")
    temp.write_text(json.dumps(value,ensure_ascii=False,indent=2),encoding="utf-8")
    temp.replace(path)

def extract_adapter(prior, dest):
    dest.mkdir()
    allowed=("adapter_config.json","adapter_model.safetensors","tokenizer.json","tokenizer_config.json","chat_template.jinja")
    with zipfile.ZipFile(prior) as z:
        for name in allowed:
            matches=[i for i in z.infolist() if i.filename.endswith("/SEYVEO_Pilot07_adapter/"+name)]
            if len(matches)!=1 or matches[0].file_size>512*1024*1024:
                raise ValueError("Missing or oversized adapter member: "+name)
            with z.open(matches[0]) as src,(dest/name).open("xb") as dst:
                shutil.copyfileobj(src,dst)

def file_hash(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda:f.read(1024*1024),b""):
            h.update(block)
    return h.hexdigest()

def train_cycle(prior, rows, cases, manifest, output):
    if manifest["approved_new"]<MIN_NEW:
        raise ValueError(f"Need {MIN_NEW} reviewed new examples before training; found {manifest['approved_new']}")
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainingArguments, set_seed
    from peft import PeftModel, prepare_model_for_kbit_training
    from safetensors.torch import load_file
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU required; use check mode on CPU")
    set_seed(909)
    output.mkdir(parents=True,exist_ok=False)
    source=output/"source_adapter"
    extract_adapter(prior,source)
    source_hash=file_hash(source/"adapter_model.safetensors")
    write_json(output/"status.json",{"stage":"loading","source_sha256":source_hash,"dataset_digest":manifest["dataset_digest"],"release_approved":False})
    tokenizer=AutoTokenizer.from_pretrained(str(source),trust_remote_code=False)
    if tokenizer.pad_token_id is None:
        tokenizer.pad_token=tokenizer.eos_token
    if tokenizer.eos_token_id is None:
        raise ValueError("No EOS token")
    base=AutoModelForCausalLM.from_pretrained(BASE,device_map={"":0},torch_dtype=torch.float16,trust_remote_code=False)
    base=prepare_model_for_kbit_training(base,use_gradient_checkpointing=True)
    model=PeftModel.from_pretrained(base,str(source),is_trainable=True)
    if not any(p.requires_grad for p in model.parameters()):
        raise RuntimeError("Adapter is not trainable")
    def prompt(q):
        return tokenizer.apply_chat_template([{"role":"system","content":SYSTEM},{"role":"user","content":q}],tokenize=False,add_generation_prompt=True)
    items=[]
    for q,a in rows:
        p=tokenizer(prompt(q),add_special_tokens=False)["input_ids"]
        answer=tokenizer(a,add_special_tokens=False)["input_ids"]+[tokenizer.eos_token_id]
        if len(p)+len(answer)>1024:
            raise ValueError("A reviewed example exceeds 1024 tokens; re-review a shorter version rather than dropping it")
        items.append({"input_ids":p+answer,"labels":[-100]*len(p)+answer,"attention_mask":[1]*(len(p)+len(answer))})
    class Data(torch.utils.data.Dataset):
        def __len__(self):return len(items)
        def __getitem__(self,i):return items[i]
    def collate(batch):
        n=max(len(x["input_ids"]) for x in batch)
        return {k:torch.tensor([x[k]+[v]*(n-len(x[k])) for x in batch],dtype=torch.long)
                for k,v in (("input_ids",tokenizer.pad_token_id),("labels",-100),("attention_mask",0))}
    @torch.inference_mode()
    def evaluate(label):
        model.eval()
        model.config.use_cache=True
        results=[]
        for i,c in enumerate(cases,1):
            inputs=tokenizer(prompt(c["question"]),add_special_tokens=False,return_tensors="pt").to("cuda:0")
            limit=64 if c["grading"]=="exact" else 256
            out=model.generate(**inputs,max_new_tokens=limit,do_sample=False,pad_token_id=tokenizer.pad_token_id)
            answer=tokenizer.decode(out[0,inputs["input_ids"].shape[1]:],skip_special_tokens=True).strip()
            results.append({"id":c["id"],"topic":c["topic"],"question":c["question"],"expected":c["expected"],
                "answer":answer,"passed":answer==c["expected"].strip() if c["grading"]=="exact" else None})
            if i%10==0 or i==len(cases):
                write_json(output/(label+".json"),results)
                print(label,i,"/",len(cases),flush=True)
        return results
    before=evaluate("before")
    model.train()
    model.config.use_cache=False
    args=TrainingArguments(output_dir=str(output/"checkpoints"),num_train_epochs=1,
        per_device_train_batch_size=1,gradient_accumulation_steps=16,learning_rate=1.5e-5,
        fp16=True,bf16=False,optim="adamw_torch",logging_steps=5,save_strategy="no",
        report_to="none",remove_unused_columns=False,seed=909,max_grad_norm=1.0,
        gradient_checkpointing=True,gradient_checkpointing_kwargs={"use_reentrant":False})
    trainer=Trainer(model=model,args=args,train_dataset=Data(),data_collator=collate)
    write_json(output/"status.json",{"stage":"training","examples":len(items),"release_approved":False})
    trainer.train()
    dest=output/"candidate_adapter"
    model.save_pretrained(dest,safe_serialization=True)
    tokenizer.save_pretrained(dest)
    original=load_file(str(source/"adapter_model.safetensors"))
    candidate=load_file(str(dest/"adapter_model.safetensors"))
    if set(original)!=set(candidate) or any(original[k].shape!=candidate[k].shape for k in original):
        raise RuntimeError("Adapter tensor structure changed")
    changed=sum(not torch.equal(original[k],candidate[k]) for k in original)
    if not changed:
        raise RuntimeError("Adapter tensors did not change")
    del original,candidate
    write_json(output/"status.json",{"stage":"candidate_saved","changed_tensors":changed,
        "source_sha256":source_hash,"candidate_sha256":file_hash(dest/"adapter_model.safetensors"),
        "steps":trainer.state.global_step,"release_approved":False})
    after=evaluate("after")
    result=compare(before,after)
    result.update({"changed_tensors":changed,"steps":trainer.state.global_step,"dataset_digest":manifest["dataset_digest"],
        "exam_digest":digest(cases),"before_digest":digest(before),"after_digest":digest(after),
        "source_sha256":source_hash,"candidate_sha256":file_hash(dest/"adapter_model.safetensors")})
    write_json(output/"comparison.json",result)
    # Both answer sets are retained for independent human scoring.
    write_json(output/"status.json",{"stage":"awaiting_review","comparison":result,"release_approved":False})
    print(json.dumps(result,ensure_ascii=False,indent=2),flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prior",type=Path,required=True)
    parser.add_argument("--reviewed",type=Path,required=True)
    parser.add_argument("--exam",type=Path,required=True)
    parser.add_argument("--output",type=Path)
    parser.add_argument("--train",action="store_true")
    args=parser.parse_args()
    rows,cases,manifest=inspect(args.prior,args.reviewed,args.exam)
    print(json.dumps({"base":BASE,"rows":len(rows),"approved_new":manifest["approved_new"],"exam_cases":len(cases),
        "minimum_new":MIN_NEW,"ready_for_gpu_input":manifest["approved_new"]>=MIN_NEW,"release_approved":False},ensure_ascii=False,indent=2))
    if args.train:
        if args.output is None:
            parser.error("--train requires a new --output directory")
        train_cycle(args.prior,rows,cases,manifest,args.output)
    else:
        print("Input check only. No weights changed.")

if __name__=="__main__":
    main()

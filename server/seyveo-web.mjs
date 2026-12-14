/* SEYVEO Web: public reference lookup without commercial search credentials.
 * This is a small source-backed lookup, NOT a full web search engine.
 * Only explicit public questions after consent reach Wikipedia.
 */
const clean=s=>String(s??'').replace(/<[^>]*>/g,' ').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
export function createSeyveoWebProvider({fetcher=fetch}={}){
 if(typeof fetcher!=='function')throw Error('invalid-fetcher');
 return async function lookup(question,{deepRead=false}={}){
  const query=String(question||'').trim().slice(0,300);
  if(!query)return [];
  const endpoint=new URL('https://ru.wikipedia.org/w/api.php');
  endpoint.searchParams.set('action','query');
  endpoint.searchParams.set('list','search');
  endpoint.searchParams.set('srsearch',query);
  endpoint.searchParams.set('srlimit','6');
  endpoint.searchParams.set('srprop','snippet|timestamp');
  endpoint.searchParams.set('format','json');
  const response=await fetcher(endpoint.href,{
   headers:{accept:'application/json','user-agent':'SEYVEO-Search/0.1 (public-reference-lookup)'},
   redirect:'error',signal:AbortSignal.timeout(12000)
  });
  if(!response.ok)throw Error('seyveo-source-unavailable');
  const payload=await response.json();
  if(!Array.isArray(payload?.query?.search))throw Error('invalid-reference-results');
  const results=payload.query.search.slice(0,6).flatMap(item=>{
   const title=clean(item.title).slice(0,180);
   const snippet=clean(item.snippet).slice(0,600);
   if(!title||!snippet)return [];
   const url='https://ru.wikipedia.org/wiki/'+encodeURIComponent(item.title.replace(/ /g,'_'));
   // Search timestamp is an edit time, not publication date. Never label it as published.
   const publishedAt=null;
   return [{title,snippet,url,publishedAt}];
  });
  if(!deepRead||!results.length)return results;
  // Fixed HTTPS API, no arbitrary URL fetch, no cookies or arbitrary redirects.
  // Read only two articles actually returned by the reference provider.
  const selected=results.slice(0,2);
  try{
   const article=new URL('https://ru.wikipedia.org/w/api.php');
   article.searchParams.set('action','query');
   article.searchParams.set('prop','extracts');
   article.searchParams.set('explaintext','1');
   article.searchParams.set('exsectionformat','plain');
   article.searchParams.set('exlimit','2');
   article.searchParams.set('titles',selected.map(row=>decodeURIComponent(row.url.split('/wiki/')[1]).replace(/_/g,' ')).join('|'));
   article.searchParams.set('format','json');
   article.searchParams.set('formatversion','2');
   const r=await fetcher(article.href,{headers:{accept:'application/json','user-agent':'SEYVEO-Search/0.1 (public-reference-reading)'},redirect:'error',signal:AbortSignal.timeout(6000)});
   if(!r.ok||!r.body?.getReader)return results;
   const reader=r.body.getReader(),decoder=new TextDecoder();let bytes=0,body='';
   try{
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1200000){await reader.cancel();return results}body+=decoder.decode(value,{stream:true});}
    body+=decoder.decode();
   }finally{reader.releaseLock()}
   const data=JSON.parse(body),pages=data?.query?.pages;
   if(!Array.isArray(pages))return results;
   const key=s=>String(s||'').replace(/_/g,' ').normalize('NFC').trim();
   for(const row of selected){
    const page=pages.find(p=>!p.missing&&key(p.title)===key(row.title));
    const extract=typeof page?.extract==='string'?page.extract.trim():'';
    if(extract.length<100)continue;
    row.context=extract.slice(0,6000);row.readingKind='wikipedia-article';row.readingTruncated=extract.length>6000;
   }
  }catch{/* Keep the original search result when reading is unavailable. */}
  return results;
 };
}

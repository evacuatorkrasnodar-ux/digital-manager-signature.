/* SEYVEO catalogue administration. Server-only: the caller must supply
 * the principal from authenticated operator middleware. */
import {createHash} from 'node:crypto';
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const requireReviewer=p=>{if(!p||p.verified!==true||p.role!=='reviewer'||typeof p.accountId!=='string'||!p.accountId)fail('DENIED','Authenticated reviewer required');return p};
const grantId=(trackId,right)=>'grant:'+createHash('sha256').update(trackId+'\0'+right).digest('hex').slice(0,40);

export class MusicAdmin{
 #studio;#catalog;
 constructor({studio,catalog}={}){if(!studio?.adminReleases||!catalog?.operatorCatalogue)fail('INVALID','Studio and catalogue required');this.#studio=studio;this.#catalog=catalog}
 dashboard(p,period){
  requireReviewer(p);const releases=this.#studio.adminReleases(p),tracks=this.#catalog.operatorCatalogue(),report=this.#catalog.report(period);
  return {period:report.period,releases,tracks,report,counts:{submitted:releases.filter(r=>r.status==='submitted').length,approved:releases.filter(r=>r.status==='approved').length,draftTracks:tracks.filter(t=>t.status==='draft').length,published:tracks.filter(t=>t.status==='published').length,available:tracks.filter(t=>t.status==='published'&&t.markets.length).length}};
 }
 evidence(p,releaseId){return this.#studio.reviewEvidence(requireReviewer(p),releaseId)}
 requestChanges(p,releaseId,notes){return this.#studio.requestChanges(requireReviewer(p),releaseId,notes)}
 approve(p,releaseId,{masterAgreement,compositionAgreement,evidenceReviewed}={}){
  requireReviewer(p);
  // Both contract references are explicit; the same agreement may
  // cover both rights if the operator actually verified its scope.
  if(!masterAgreement||!compositionAgreement||evidenceReviewed!==true)fail('INVALID','Verify both contracts and documents');
  return this.#studio.approve(requireReviewer(p),releaseId,{evidenceReviewed,agreementRefs:[masterAgreement,compositionAgreement]});
 }
 importRelease(p,releaseId,{countries,plans,startMs,endMs,contracts,fullScopeVerified}={}){
  requireReviewer(p);
  const release=this.#studio.adminReleases(p).find(r=>r.id===releaseId);
  if(!release)fail('NOT_FOUND','Release not found');
  if(!['approved','catalogued'].includes(release.status))fail('CONFLICT','Approval required');
  if(fullScopeVerified!==true||!Array.isArray(contracts)||contracts.length!==2||contracts.some(c=>!c||typeof c!=='object')||!['master','composition'].every(right=>contracts.some(c=>c.right===right)))fail('INVALID','Verify both rights for the entire release');
  const grants=release.tracks.flatMap(t=>contracts.map(c=>({id:grantId(t.id,c.right),trackId:t.id,right:c.right,agreementRef:c.agreementRef,payeeRef:c.payeeRef,fullScopeVerified:true,countries,plans,uses:['stream'],startMs,endMs,royalty:c.royalty})));
  return this.#studio.exportToCatalogue(p,releaseId,grants);
 }
 publish(p,trackId){
  requireReviewer(p);const track=this.#catalog.operatorCatalogue().find(t=>t.id===trackId);
  if(!track)fail('NOT_FOUND','Recording not found');
  if(track.status==='published')return {id:trackId,status:'published'};
  if(!track.canPublish)fail('DENIED','No currently valid pair of licenses for any country and plan');
  this.#catalog.publishTrack(trackId);return {id:trackId,status:'published'};
 }
 withdraw(p,trackId){requireReviewer(p);return this.#catalog.withdrawTrack(trackId)}
 revoke(p,grantId){requireReviewer(p);return this.#catalog.revokeGrant(grantId)}
}

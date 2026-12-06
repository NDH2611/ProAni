import {spawnSync} from 'node:child_process';
import {readFileSync,statSync} from 'node:fs';
const patterns=[['private key',/-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED |DSA )?PRIVATE KEY-----/],['GitHub token',/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/],['AWS access key',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],['Tailscale key',/\btskey-(?:auth|api|client)-[A-Za-z0-9_-]{15,}\b/],['credential URL',/\b(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?):\/\/[^\s/:]+:[^\s/@]+@/],['literal secret assignment',/\b(?:password|passwd|api[_-]?key|client[_-]?secret|access[_-]?token)\s*['"]?\s*(?:=>|=|:)\s*['"][^'"\r\n]{12,}['"]/i]];
const sensitive=/(?:^|\/)(?:database\.local\.php|auth-date\.local\.php|media-config\.json|gate-hashes\.json|passphrase\.dpapi|db-password\.txt|db-root-password\.txt|\.env(?:\.local)?|seed\.json)$/i;
const max=8*1024*1024;let matches=0,skipped=0,scanned=0;
function git(args,input){const r=spawnSync('git',args,{input,maxBuffer:64*1024*1024,windowsHide:true});if(r.status!==0)throw Error('Git command failed');return r.stdout;}
function scan(b,label){if(b.includes(0)){skipped++;return;}scanned++;for(const [name,re] of patterns)if(re.test(b.toString('utf8'))){matches++;console.log(`REVIEW ${name}: ${label}`);}}
try{
 const paths=git(['ls-files','-z']).toString().split('\0').filter(Boolean);
 for(const path of paths){if(sensitive.test(path)){matches++;console.log('REVIEW sensitive tracked filename');}try{const s=statSync(path);if(!s.isFile()||s.size>max){skipped++;continue;}scan(readFileSync(path),'working file '+JSON.stringify(path));}catch{skipped++;}}
 const refs=git(['rev-list','--objects','--all','HEAD']).toString().split('\n').filter(Boolean);
 const ids=[...new Set(refs.map(x=>x.split(' ')[0]))];
 const types=git(['cat-file','--batch-check=%(objectname) %(objecttype) %(objectsize)'],ids.join('\n')+'\n').toString().trim().split('\n');
 for(const row of refs){const path=row.slice(row.indexOf(' ')+1);if(row.includes(' ')&&sensitive.test(path)){matches++;console.log('REVIEW historical sensitive filename in object '+row.split(' ')[0]);}}
 for(const row of types){const [id,type,size]=row.split(' ');if(type!=='blob')continue;if(Number(size)>max){skipped++;continue;}scan(git(['cat-file','blob',id]),'Git blob '+id);}
 console.log(JSON.stringify({scanned,skippedBinaryLargeOrMissing:skipped,reviewFindings:matches}));
 console.log('Heuristic only; values never printed. Review findings manually; this is not proof of absence.');
 process.exitCode=matches?2:0;
}catch{console.error('FAIL incomplete Git scan');process.exitCode=1;}

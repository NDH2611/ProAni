import {readState} from './policy.mjs';
const s=readState(process.argv[2]);for(const [u,a] of Object.entries(s.accounts)){if(!a.totp||a.totp.lastStep<0)throw Error('No tested TOTP for '+u);console.log('PASS factor configured: '+u);}

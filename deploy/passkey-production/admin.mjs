import {createHash,randomBytes} from 'node:crypto';
import {existsSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {newAccount,newTotp,readState,saveState,validateState} from './policy.mjs';
const [action,dir,origin,account]=process.argv.slice(2),file=join(dir||'','state.json');
if(!dir||!origin)throw Error('Arguments required');
if(action==='Init'){
 if(existsSync(file))throw Error('State already exists; no overwrite');
 const a=newAccount(),b=newAccount();const state=validateState({version:1,origin,accounts:{hoa:a.record,huong:b.record}});
 mkdirSync(dir,{recursive:true,mode:0o700});saveState(file,state);
 console.log('Store these separate one-time enrollment codes in a password manager. Never send them in chat or Git.');console.log('hoa : '+a.code);console.log('huong : '+b.code);
}else if(action==='RotateAll'){
 const state=readState(file);
 if(state.origin!==origin)throw Error('Origin changed');
 const issued=Object.keys(state.accounts).map(u=>({u,passkey:newAccount(),totp:newTotp()}));
 for(const {u,passkey,totp} of issued)state.accounts[u]={...passkey.record,totp:totp.record};
 saveState(file,state);
 console.log('Store each account set separately. Do not send these secrets in chat or Git.');
 for(const {u,passkey,totp} of issued){
  console.log('\nAccount: '+u);
  console.log('One-time Passkey enrollment code: '+passkey.code);
  console.log('Authenticator setup key (time based, SHA1, 6 digits, 30 seconds): '+totp.secret);
  console.log('Single-use recovery codes:\n'+totp.codes.join('\n'));
 }
}else if(action==='Reset'){
 if(!['hoa','huong'].includes(account))throw Error('Invalid account');const state=readState(file);if(state.origin!==origin)throw Error('Origin changed');
 const a=newAccount();if(state.accounts[account].totp)a.record.totp=state.accounts[account].totp;state.accounts[account]=a.record;saveState(file,state);console.log('New one-time enrollment code for '+account+' : '+a.code);console.log('Previous credential revoked; other account unchanged.');
}else if(action==='Totp'||action==='TotpReset'){
 if(!['hoa','huong'].includes(account))throw Error('Invalid account');const state=readState(file);if(state.origin!==origin)throw Error('Origin changed');if(action==='Totp'&&state.accounts[account].totp){console.log('TOTP already configured for '+account+'; existing key retained.');process.exit(0);}if(action==='TotpReset'&&!state.accounts[account].totp)throw Error('TOTP not configured');const t=newTotp();state.accounts[account].totp=t.record;saveState(file,state);console.log('Account: '+account+'\nAuthenticator setup key (time based, SHA1, 6 digits, 30 seconds): '+t.secret+'\nSingle use recovery codes (store offline):\n'+t.codes.join('\n'));
}else if(action==='Recovery'){
 if(!['hoa','huong'].includes(account))throw Error('Invalid account');
 const state=readState(file);
 if(state.origin!==origin)throw Error('Origin changed');
 const totp=state.accounts[account].totp;
 if(!totp)throw Error('TOTP not configured for '+account);
 const codes=Array.from({length:8},()=>randomBytes(16).toString('hex'));
 totp.recovery=codes.map(code=>createHash('sha256').update(code).digest('hex'));
 saveState(file,state);
 console.log('New one-time recovery codes for '+account+'. Store privately. Previous recovery codes are revoked.');
 console.log(codes.join('\n'));
}else if(action==='Status'){
 const state=readState(file);if(state.origin!==origin)throw Error('Origin changed');for(const [u,a] of Object.entries(state.accounts))console.log(u+': '+(a.credential?'ENROLLED':'PENDING')+'; TOTP: '+(a.totp?(a.totp.lastStep>=0?'TESTED':'CONFIGURED'):'NOT CONFIGURED'));
}else throw Error('Unknown action');

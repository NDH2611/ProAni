import {existsSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {newTotp,readState,saveState,validateState} from './policy.mjs';

const [action,dir,origin,account]=process.argv.slice(2);
if(!dir||!origin)throw Error('Arguments required');
const file=join(dir,'state.json');

function issueKeys(state,accounts){
 const issued=accounts.map(u=>({u,...newTotp()}));
 for(const {u,record} of issued)state.accounts[u]={totp:record};
 saveState(file,state);
 for(const {u,secret} of issued){
  console.log('Account: '+u);
  console.log('Authenticator setup key (time based, SHA1, 6 digits, 30 seconds): '+secret);
 }
}

if(action==='Init'){
 if(existsSync(file))throw Error('State already exists; no overwrite');
 const state=validateState({version:1,origin,accounts:{hoa:{},huong:{}}});
 mkdirSync(dir,{recursive:true,mode:0o700});
 issueKeys(state,Object.keys(state.accounts));
}else{
 const state=readState(file);
 if(state.origin!==origin)throw Error('Origin changed');
 switch(action){
 case 'RotateAll':
  issueKeys(state,Object.keys(state.accounts));
  break;
 case 'Totp':
 case 'TotpReset':
  if(!Object.hasOwn(state.accounts,account))throw Error('Invalid account');
  if(action==='Totp'&&state.accounts[account].totp){
   console.log('TOTP already configured for '+account);
   break;
  }
  issueKeys(state,[account]);
  break;
 case 'Status':
  for(const [u,a] of Object.entries(state.accounts)){
   console.log(u+': TOTP: '+(a.totp?(a.totp.lastStep>=0?'TESTED':'CONFIGURED'):'NOT CONFIGURED'));
  }
  break;
 default:
  throw Error('Unknown action');
 }
}

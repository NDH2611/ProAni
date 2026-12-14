'use strict';
const albumPhoto=()=>({date:'',title:'',description:''});
const OCCASION_REGISTRY = Object.freeze([
 {id:'art',name:'Tranh',icon:'🎨',layout:'art',create:()=>({date:'',title:'',message:''}),addLabel:'+ Thêm trang'},
 {id:'diary',name:'Nhật kí',icon:'📖',layout:'diary',create:()=>({left:'',right:''}),addLabel:'+ Thêm trang'},
 {id:'album',name:'Album',icon:'🖼️',layout:'album',create:()=>({left:albumPhoto(),right:albumPhoto()}),addLabel:'+ Thêm 2 trang'},
 {id:'voice',name:'Lời nhắn',icon:'🎙️',layout:'voice',create:()=>({title:'',author:'',date:'',note:''}),addLabel:'+ Thêm lời nhắn'},
 {id:'wishes',name:'Wish',icon:'💌',layout:'wishes',initial:newWishTree,addLabel:'Lấy giấy'},
 {id:'tet',name:'Tết',icon:'🧧',standalone:'tet'},
 {id:'music',name:'Music',icon:'🎵',standalone:'music'}
]);

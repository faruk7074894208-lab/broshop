const $=s=>document.querySelector(s);
const state={user:JSON.parse(localStorage.getItem("bro_user")||"null"),token:localStorage.getItem("bro_token")||"",guest_id:localStorage.getItem("bro_guest")||("g"+Math.random().toString(36).slice(2)),cat:"",q:"",sort:"new",page:1,addresses:[],cart:[],quote:null,view:"home",arg:"",wishIds:[],supportSeller:""};
localStorage.setItem("bro_guest",state.guest_id);

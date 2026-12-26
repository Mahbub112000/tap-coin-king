import React,{useState} from 'react';
export function SpriteIcon(props:any){
 const name=props.name||'';const size=props.size||24;const className=props.className||'';const style=props.style||{};
 const [err,setErr]=useState(0);
 const big=size>=110||name.indexOf('tap_coin')>=0;
 const logo=!big&&(name.indexOf('logo')>=0||name.indexOf('crown')>=0||name.indexOf('coin')>=0);
 const px=big?size:(logo?Math.round(size*2.5):size);
 const files=big?['silver_tap_coin.png']:[name+'.png','silver_tap_coin.png'];
 const src=(import.meta as any).env.BASE_URL+'assets/images/'+files[Math.min(err,files.length-1)];
 const cls=className.split(' ').filter((c:string)=>c.indexOf('w-')!==0&&c.indexOf('h-')!==0).join(' ');
 const st=Object.assign({width:px,height:px,objectFit:'contain',filter:big?'sepia(1) saturate(4) hue-rotate(5deg) brightness(1.1)':undefined},style);
 return <img src={src} alt="" draggable={false} onError={()=>setErr(err+1)} className={cls} style={st}/>;
}
export default SpriteIcon;

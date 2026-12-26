import React from 'react';
export default function SpriteIcon({config,className,style,...rest}:any){
  let raw = typeof config==='string' ? config : (config?.src||config?.image||config?.url||config?.idle||'');
  let file = String(raw).split('/').pop() || 'silver_tap_coin_idle.png';
  if(!file.endsWith('.png')) file='silver_tap_coin_idle.png';
  const src = import.meta.env.BASE_URL + 'assets/images/' + file;
  return <img src={src} alt="" draggable={false} className={className}
    style={{width:'260px',height:'260px',objectFit:'contain',display:'block',...style}} {...rest}/>;
}
export { SpriteIcon };

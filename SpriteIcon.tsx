import React, { useState } from 'react';
export const SpriteIcon: React.FC<any> = ({ name, size = 24, className = '', assets, style }) => {
  const [err, setErr] = useState(0);
  const paths = [assets?.[name], `assets/images/${name}.png`, `assets/images/${name}_other.png`, `assets/images/${name}_idle.png`].filter(Boolean);
  if (err >= paths.length) return <span className={className} style={{fontSize:size*0.6,...style}}>🪙</span>;
  return <img src={paths[err]} onError={() => setErr(err+1)} className={className} style={{width:size,height:size,objectFit:'contain',...style}} alt="" draggable={false} />;
};
export default SpriteIcon;

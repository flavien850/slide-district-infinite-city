import * as THREE from 'three';

function makeFacadeCanvas(city, kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible pour les textures de façade.');

  const palettes = {
    tokyo: { base:'#24313a', mid:'#344550', light:'#53636b', dark:'#17232b', rough:78 },
    paris: { base:'#b8a98f', mid:'#c9b99d', light:'#ded0b6', dark:'#8d806d', rough:192 },
    la: { base:'#88857e', mid:'#a19b91', light:'#b7afa2', dark:'#65635f', rough:205 },
    alps: { base:'#59483a', mid:'#795b42', light:'#9b7856', dark:'#382d25', rough:220 },
    port: { base:'#35444c', mid:'#53646d', light:'#73858d', dark:'#1e2b31', rough:164 },
    london: { base:'#675449', mid:'#8a7466', light:'#b49f89', dark:'#3f3430', rough:188 },
    seoul: { base:'#263b4e', mid:'#3e566b', light:'#6f899b', dark:'#142636', rough:92 },
    dubai: { base:'#857866', mid:'#ac9a7f', light:'#d4c3a5', dark:'#554d45', rough:142 },
    neo: { base:'#211d3c', mid:'#3c3562', light:'#665c96', dark:'#0e1329', rough:72 },
    newyork: { base:'#28343e', mid:'#40515d', light:'#71838c', dark:'#17232d', rough:82 },
    barcelona: { base:'#ba8f70', mid:'#d0aa86', light:'#e7c7a2', dark:'#835f4b', rough:168 },
    rome: { base:'#9b806b', mid:'#b79b80', light:'#d5b997', dark:'#6b5144', rough:184 },
    sydney: { base:'#2b4d60', mid:'#467087', light:'#7ea2b2', dark:'#173344', rough:88 },
  };
  const p = palettes[city] || palettes.tokyo;

  if (kind === 'color') {
    ctx.fillStyle = p.base;
    ctx.fillRect(0, 0, 1024, 1024);

    if (city === 'paris') {
      // Limestone ashlar: staggered blocks, fine mortar and subtle age variation.
      for (let row = 0; row < 24; row++) {
        const y = row * 44;
        ctx.fillStyle = row % 3 === 0 ? p.mid : p.base;
        ctx.fillRect(0, y, 1024, 2);
        const offset = row % 2 ? -28 : 0;
        for (let x = offset; x < 1100; x += 128) {
          const tone = (Math.abs(Math.floor(x / 128) + row * 7) % 4);
          ctx.fillStyle = [p.mid, p.light, p.base, '#a99a82'][tone];
          ctx.globalAlpha = 0.25;
          ctx.fillRect(x + 2, y + 3, 124, 39);
          ctx.globalAlpha = 1;
          ctx.fillStyle = p.dark;
          ctx.globalAlpha = 0.32;
          ctx.fillRect(x, y, 1.5, 44);
          ctx.globalAlpha = 1;
        }
      }
      for (let i = 0; i < 95; i++) {
        const x = (i * 193) % 1024;
        const y = (i * 307) % 1024;
        ctx.fillStyle = i % 2 ? p.dark : p.light;
        ctx.globalAlpha = 0.08;
        ctx.fillRect(x, y, 2 + (i % 5), 10 + (i % 17));
      }
    } else if (city === 'port') {
      for(let x=0;x<1024;x+=42){const rib=ctx.createLinearGradient(x,0,x+42,0);rib.addColorStop(0,p.dark);rib.addColorStop(.18,p.mid);rib.addColorStop(.48,p.light);rib.addColorStop(.68,p.mid);rib.addColorStop(1,p.dark);ctx.fillStyle=rib;ctx.fillRect(x+2,0,38,1024);ctx.fillStyle='rgba(8,17,22,.55)';ctx.fillRect(x,0,2,1024);}
      for(let y=0;y<1024;y+=192){ctx.fillStyle='rgba(12,20,25,.58)';ctx.fillRect(0,y,1024,5);ctx.fillStyle='rgba(214,221,222,.13)';ctx.fillRect(0,y+6,1024,2);}
      for(let i=0;i<210;i++){const x=(i*127)%1024,y=(i*293)%1024;ctx.fillStyle=i%2?'#a56b43':'#c3a17a';ctx.globalAlpha=.07;ctx.fillRect(x,y,2+(i%4),12+(i%29));}
      ctx.globalAlpha=1;
    } else if (city === 'tokyo') {
      // Dark anodised cladding with narrow metal seams and glass spandrel bands.
      for (let x = 0; x < 1024; x += 64) {
        ctx.fillStyle = x % 128 === 0 ? p.mid : p.base;
        ctx.fillRect(x + 2, 0, 60, 1024);
        const shine = ctx.createLinearGradient(x, 0, x + 64, 0);
        shine.addColorStop(0, 'rgba(255,255,255,.02)');
        shine.addColorStop(.42, 'rgba(190,225,240,.12)');
        shine.addColorStop(1, 'rgba(0,0,0,.18)');
        ctx.fillStyle = shine;
        ctx.fillRect(x + 3, 0, 58, 1024);
        ctx.fillStyle = '#101a21';
        ctx.fillRect(x, 0, 2, 1024);
      }
      for (let y = 0; y < 1024; y += 84) {
        ctx.fillStyle = 'rgba(8,15,20,.55)';
        ctx.fillRect(0, y, 1024, 3);
        ctx.fillStyle = 'rgba(170,215,230,.12)';
        ctx.fillRect(0, y + 4, 1024, 2);
      }
      for (let i = 0; i < 140; i++) {
        const x = (i * 157) % 1024;
        const y = (i * 271) % 1024;
        ctx.fillStyle = i % 3 === 0 ? '#91b5c3' : '#0c1820';
        ctx.globalAlpha = 0.12;
        ctx.fillRect(x, y, 1 + (i % 3), 18 + (i % 42));
      }
    } else if (city === 'london') {
      // London brick and pale stone courses.
      for (let y = 0; y < 1024; y += 52) {
        const offset = (Math.floor(y / 52) % 2) * 54;
        ctx.fillStyle = 'rgba(25,18,16,.22)'; ctx.fillRect(0,y,1024,2);
        for (let x = -54; x < 1080; x += 108) {
          ctx.fillStyle = (Math.floor((x + offset) / 108) % 3) ? p.mid : p.light;
          ctx.globalAlpha = .22; ctx.fillRect(x+2,y+3,104,46); ctx.globalAlpha = 1;
        }
      }
    } else if (city === 'newyork') {
      // Midtown curtain-wall towers: deep blue glass, steel mullions and stacked office floors.
      const gradient=ctx.createLinearGradient(0,0,1024,0);
      gradient.addColorStop(0,p.dark);gradient.addColorStop(.24,p.mid);gradient.addColorStop(.55,p.light);gradient.addColorStop(.82,p.mid);gradient.addColorStop(1,p.dark);
      ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,1024);
      for(let x=0;x<1024;x+=72){ctx.fillStyle='rgba(5,14,22,.58)';ctx.fillRect(x,0,5,1024);ctx.fillStyle='rgba(204,230,242,.16)';ctx.fillRect(x+8,0,2,1024);}
      for(let y=0;y<1024;y+=96){ctx.fillStyle='rgba(8,18,26,.42)';ctx.fillRect(0,y,1024,4);ctx.fillStyle='rgba(219,232,237,.11)';ctx.fillRect(0,y+6,1024,2);}
      for(let i=0;i<180;i++){const x=(i*163)%1024,y=(i*277)%1024;ctx.fillStyle=i%4===0?'#f5d9a1':'#9bc7d7';ctx.globalAlpha=.12;ctx.fillRect(x,y,2+(i%3),20+(i%35));}
      ctx.globalAlpha=1;
    } else if (city === 'barcelona') {
      // Mediterranean stucco with terracotta courses, pale stone trim and balcony rhythm.
      const gradient=ctx.createLinearGradient(0,0,1024,1024);
      gradient.addColorStop(0,p.light);gradient.addColorStop(.52,p.base);gradient.addColorStop(1,p.mid);
      ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,1024);
      for(let y=0;y<1024;y+=112){ctx.fillStyle='rgba(104,65,46,.24)';ctx.fillRect(0,y,1024,4);ctx.fillStyle='rgba(255,235,207,.23)';ctx.fillRect(0,y+5,1024,3);}
      for(let x=0;x<1024;x+=128){ctx.fillStyle='rgba(96,61,45,.2)';ctx.fillRect(x,0,3,1024);ctx.fillStyle='rgba(255,246,225,.2)';ctx.fillRect(x+5,0,2,1024);}
      for(let i=0;i<80;i++){const x=(i*179)%1024,y=(i*313)%1024;ctx.fillStyle=i%2?p.dark:p.light;ctx.globalAlpha=.08;ctx.fillRect(x,y,4,8+(i%20));}
      ctx.globalAlpha=1;
    } else if (city === 'rome') {
      // Roman travertine blocks with broad cornice lines and weathered warm stone.
      ctx.fillStyle=p.base;ctx.fillRect(0,0,1024,1024);
      for(let y=0;y<1024;y+=68){
        ctx.fillStyle='rgba(75,53,42,.27)';ctx.fillRect(0,y,1024,3);
        ctx.fillStyle='rgba(248,222,188,.18)';ctx.fillRect(0,y+5,1024,2);
        const offset=(Math.floor(y/68)%2)*72;
        for(let x=-72;x<1090;x+=144){ctx.fillStyle=(Math.floor((x+offset)/144)%3)===0?p.light:p.mid;ctx.globalAlpha=.19;ctx.fillRect(x+3,y+8,138,55);ctx.globalAlpha=1;}
      }
      for(let i=0;i<210;i++){const x=(i*101)%1024,y=(i*239)%1024;ctx.fillStyle=i%2?p.dark:p.light;ctx.globalAlpha=.075;ctx.fillRect(x,y,2+(i%4),12+(i%24));}
      ctx.globalAlpha=1;
    } else if (city === 'sydney') {
      // Harbourfront glass towers with bright horizontal slab edges and cool reflected sky.
      const gradient=ctx.createLinearGradient(0,0,0,1024);
      gradient.addColorStop(0,p.light);gradient.addColorStop(.34,p.mid);gradient.addColorStop(.7,p.base);gradient.addColorStop(1,p.dark);
      ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,1024);
      for(let y=0;y<1024;y+=88){ctx.fillStyle='rgba(9,24,34,.5)';ctx.fillRect(0,y,1024,4);ctx.fillStyle='rgba(210,238,245,.25)';ctx.fillRect(0,y+6,1024,3);}
      for(let x=0;x<1024;x+=86){ctx.fillStyle='rgba(4,17,26,.38)';ctx.fillRect(x,0,4,1024);ctx.fillStyle='rgba(192,225,238,.18)';ctx.fillRect(x+7,0,2,1024);}
      for(let i=0;i<110;i++){const x=(i*137)%1024,y=(i*251)%1024;ctx.fillStyle=i%3?'#a9d1df':'#f2d5a5';ctx.globalAlpha=.13;ctx.fillRect(x,y,2+(i%3),18+(i%38));}
      ctx.globalAlpha=1;
    } else if (city === 'seoul') {
      // Contemporary blue-grey curtain wall with vertical mullions.
      const gradient=ctx.createLinearGradient(0,0,1024,0);
      gradient.addColorStop(0,p.dark);gradient.addColorStop(.28,p.mid);gradient.addColorStop(.58,p.light);gradient.addColorStop(1,p.base);
      ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,1024);
      for(let x=0;x<1024;x+=96){ctx.fillStyle='rgba(6,17,28,.52)';ctx.fillRect(x,0,5,1024);ctx.fillStyle='rgba(190,225,245,.18)';ctx.fillRect(x+7,0,2,1024);}
      for(let y=0;y<1024;y+=112){ctx.fillStyle='rgba(8,18,28,.35)';ctx.fillRect(0,y,1024,3);}
    } else if (city === 'dubai') {
      // Warm limestone panels with narrow metallic sunshades.
      ctx.fillStyle=p.base;ctx.fillRect(0,0,1024,1024);
      for(let y=0;y<1024;y+=76){ctx.fillStyle='rgba(255,244,218,.18)';ctx.fillRect(0,y,1024,3);}
      for(let x=0;x<1024;x+=72){ctx.fillStyle=p.mid;ctx.globalAlpha=.35;ctx.fillRect(x,0,5,1024);ctx.globalAlpha=1;}
      for(let i=0;i<120;i++){const x=(i*131)%1024,y=(i*277)%1024;ctx.fillStyle=i%2?p.dark:p.light;ctx.globalAlpha=.08;ctx.fillRect(x,y,3,14+(i%32));}
      ctx.globalAlpha=1;
    } else if (city === 'neo') {
      // Fictional neon cladding, dark composite panels and luminous seams.
      const gradient=ctx.createLinearGradient(0,0,1024,1024);
      gradient.addColorStop(0,p.dark);gradient.addColorStop(.48,p.base);gradient.addColorStop(1,p.mid);
      ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,1024);
      for(let x=0;x<1024;x+=80){ctx.fillStyle='rgba(255,77,225,.28)';ctx.fillRect(x,0,2,1024);ctx.fillStyle='rgba(75,216,255,.16)';ctx.fillRect(x+5,0,1,1024);}
      for(let y=0;y<1024;y+=128){ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(0,y,1024,4);}
    } else if (city === 'la') {
      // Sun-faded stucco, expansion joints and rain/dust streaking.
      const gradient = ctx.createLinearGradient(0, 0, 1024, 0);
      gradient.addColorStop(0, p.dark);
      gradient.addColorStop(.18, p.mid);
      gradient.addColorStop(.76, p.base);
      gradient.addColorStop(1, p.light);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 1024, 1024);
      for (let y = 0; y < 1024; y += 192) {
        ctx.fillStyle = 'rgba(25,27,27,.16)';
        ctx.fillRect(0, y, 1024, 3);
        ctx.fillStyle = 'rgba(255,245,225,.12)';
        ctx.fillRect(0, y + 4, 1024, 2);
      }
      for (let x = 0; x < 1024; x += 256) {
        ctx.fillStyle = 'rgba(25,27,27,.13)';
        ctx.fillRect(x, 0, 2, 1024);
      }
      for (let i = 0; i < 380; i++) {
        const x = (i * 73) % 1024;
        const y = (i * 191) % 1024;
        ctx.fillStyle = i % 2 ? '#f0e5d3' : '#302f2b';
        ctx.globalAlpha = 0.055;
        ctx.fillRect(x, y, 2 + (i % 7), 2 + (i % 11));
      }
    } else {
      for (let y = 0; y < 1024; y += 42) {
        ctx.fillStyle = 'rgba(20,12,8,.28)';
        ctx.fillRect(0, y, 1024, 3);
      }
      for (let x = 0; x < 1024; x += 86) {
        ctx.fillStyle = 'rgba(240,205,160,.12)';
        ctx.fillRect(x, 0, 3, 1024);
      }
    }
  } else {
    const base = kind === 'normal' ? '#8080ff' : `rgb(${p.rough},${p.rough},${p.rough})`;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 1024);
    if (kind === 'normal') {
      ctx.strokeStyle = 'rgba(104,142,250,.72)';
      ctx.lineWidth = city === 'paris' ? 3 : 2;
      for (let y = 0; y < 1024; y += city === 'paris' ? 44 : city === 'tokyo' ? 84 : 192) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(151,119,255,.55)';
      for (let x = 0; x < 1024; x += city === 'paris' ? 128 : city === 'port' ? 42 : 64) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1024); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(40,40,40,.22)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 1024; y += 64) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
}

export function createCityFacadeMaterial(city = 'tokyo') {
  const colorCanvas = makeFacadeCanvas(city, 'color');
  const normalCanvas = makeFacadeCanvas(city, 'normal');
  const roughnessCanvas = makeFacadeCanvas(city, 'roughness');
  const map = new THREE.CanvasTexture(colorCanvas);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughnessCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  normalMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  for (const texture of [map, normalMap, roughnessMap]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
  }

  const isTokyo = city === 'tokyo';
  const isPort = city === 'port';
  const isGlassCity = ['seoul','dubai','neo','newyork','sydney'].includes(city);
  const material = new THREE.MeshPhysicalMaterial({
    map,
    normalMap,
    roughnessMap,
    color: 0xffffff,
    metalness: isTokyo ? 0.38 : isPort ? 0.52 : isGlassCity ? 0.3 : city === 'la' ? 0.12 : 0.035,
    roughness: isTokyo ? 0.42 : isPort ? 0.62 : isGlassCity ? 0.48 : city === 'paris' || city === 'london' ? 0.86 : 0.82,
    clearcoat: isTokyo ? 0.42 : isPort ? 0.2 : isGlassCity ? 0.34 : 0.08,
    clearcoatRoughness: isTokyo ? 0.28 : isPort ? 0.46 : isGlassCity ? 0.24 : 0.72,
    envMapIntensity: isTokyo ? 1.45 : isPort ? 0.96 : isGlassCity ? 1.25 : 0.78,
  });
  material.name = `city-facade-pbr-${city}`;
  return { material, textures: [map, normalMap, roughnessMap] };
}

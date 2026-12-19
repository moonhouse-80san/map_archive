(() => {
    const cache=new WeakMap();
    const readChunks=buffer=>{
        const view=new DataView(buffer),chunks=[];
        if(view.byteLength<12||view.getUint32(0,false)!==0x52494646||view.getUint32(8,false)!==0x57454250)return chunks;
        for(let offset=12;offset+8<=view.byteLength;){
            const size=view.getUint32(offset+4,true),end=offset+8+size;
            if(end>view.byteLength)break;
            const type=view.getUint32(offset,false);
            if(type===0x45584946){let start=offset+8;if(size>=6&&view.getUint32(start,false)===0x45786966&&view.getUint16(start+4,false)===0)start+=6;chunks.push({type:'exif',data:buffer.slice(start,end)});}
            if(type===0x584d5020)chunks.push({type:'xmp',data:buffer.slice(offset+8,end)});
            offset=end+size%2;
        }
        return chunks;
    };
    const parse=async file=>{
        let data={};
        const options={reviveValues:false,xmp:true,icc:false,iptc:false,jfif:false,ihdr:false};
        if(file.type==='image/webp'||/\.webp$/i.test(file.name)){
            const chunks=readChunks(await file.arrayBuffer());
            for(const chunk of chunks){try{const parsed=await window.exifr.parse(chunk.data,options);data={...data,...parsed};}catch{}}
            for(const chunk of chunks.filter(x=>x.type==='xmp')){
                const xml=new DOMParser().parseFromString(new TextDecoder().decode(chunk.data),'application/xml');
                for(const node of xml.getElementsByTagName('*')){
                    if(!node.children.length&&node.textContent.trim())data[node.localName]??=node.textContent.trim();
                    for(const attr of node.attributes)data[attr.localName]??=attr.value;
                }
            }
        }else data=await window.exifr.parse(file,options)||{};
        const text=value=>typeof value==='string'?value.replace(/\0/g,'').trim().replace(/\s+/g,' ').slice(0,150):'';
        const name=(make,model)=>{make=text(make);model=text(model);return model?(make&&!model.toLowerCase().startsWith(make.toLowerCase())?make+' '+model:model).slice(0,150):'';};
        const camera=name(data.Make,data.Model),lens=name(data.LensMake,data.LensModel||data.Lens),equipment=[];
        if(camera)equipment.push({kind:'camera',name:camera,model:text(data.Model)});
        if(lens)equipment.push({kind:'lens',name:lens,model:text(data.LensModel||data.Lens)});
        const coordinate=(value,ref)=>{
            if(typeof value==='number')return /[SW]/i.test(ref||'')?-Math.abs(value):value;
            if(Array.isArray(value)){const n=value.map(Number);if(n.every(Number.isFinite))return coordinate(n[0]+(n[1]||0)/60+(n[2]||0)/3600,ref);}
            if(typeof value!=='string')return NaN;
            const parts=value.match(/-?\d+(?:\.\d+)?/g)?.map(Number);if(!parts?.length)return NaN;
            const result=parts[0]+(parts[1]||0)/60+(parts[2]||0)/3600;
            return /[SW]/i.test(value+String(ref||''))?-Math.abs(result):result;
        };
        const lat=coordinate(data.latitude??data.GPSLatitude,data.GPSLatitudeRef),lng=coordinate(data.longitude??data.GPSLongitude,data.GPSLongitudeRef),result={};
        if(equipment.length)result.equipment=equipment;
        if(Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180)result.position={lat,lng};
        const date=String(data.DateTimeOriginal||data.DateCreated||data.CreateDate||data.DateTimeDigitized||'');
        const match=date.match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
        if(match){const [,y,m,d,h,min,sec='00']=match,check=new Date(Date.UTC(+y,+m-1,+d,+h,+min,+sec));if(+y>=1000&&check.getUTCFullYear()===+y&&check.getUTCMonth()===+m-1&&check.getUTCDate()===+d&&+h<24&&+min<60&&+sec<60)result.recordedAt=`${y}-${m}-${d}T${h}:${min}`;}
        return result;
    };
    const read=file=>{if(!cache.has(file))cache.set(file,parse(file));return cache.get(file);};
    const now=()=>{const date=new Date(),pad=value=>String(value).padStart(2,'0');return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;};
    window.recordingMapPhotoMetadata={read,now,paths:['M12 2v4m0 12v4M2 12h4m12 0h4M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0','M5 4h14v16H5zM8 2v4m8-4v4M5 9h14M12 12v4h3','M3 7h5l2-3h4l2 3h5v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 4l8 14M4 9h16M5 17l11-14','M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0']};
})();

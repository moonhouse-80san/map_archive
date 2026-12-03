(() => {
    const cache = new WeakMap();
    const parse = async file => {
        let input = file;
        if (file.type === 'image/webp') {
            const buffer = await file.arrayBuffer(), view = new DataView(buffer);
            if (view.byteLength < 12 || view.getUint32(0,false) !== 0x52494646 || view.getUint32(8,false) !== 0x57454250) return {};
            input = null;
            for (let offset = 12; offset + 8 <= view.byteLength;) {
                const size = view.getUint32(offset + 4,true), end = offset + 8 + size;
                if (end > view.byteLength) break;
                if (view.getUint32(offset,false) === 0x45584946) {
                    let start = offset + 8;
                    if (size >= 6 && view.getUint32(start,false) === 0x45786966 && view.getUint16(start+4,false) === 0) start += 6;
                    input = buffer.slice(start,end); break;
                }
                offset = end + size % 2;
            }
            if (!input) return {};
        }
        const data = await window.exifr.parse(input,{reviveValues:false,xmp:false,icc:false,iptc:false,jfif:false,ihdr:false}) || {};
        const text = value => typeof value === 'string' ? value.replace(/\0/g,'').trim().replace(/\s+/g,' ').slice(0,150) : '';
        const name = (make,model) => {make=text(make);model=text(model);return model ? (make && !model.toLowerCase().startsWith(make.toLowerCase()) ? make+' '+model : model).slice(0,150) : '';};
        const equipment = [];
        const camera = name(data.Make,data.Model), lens = name(data.LensMake,data.LensModel);
        if(camera)equipment.push({kind:'camera',name:camera,model:text(data.Model)});
        if(lens)equipment.push({kind:'lens',name:lens,model:text(data.LensModel)});
        const result = {}; if(equipment.length)result.equipment=equipment;
        if (typeof data.latitude === 'number' && typeof data.longitude === 'number' && Number.isFinite(data.latitude) && Number.isFinite(data.longitude) && Math.abs(data.latitude) <= 90 && Math.abs(data.longitude) <= 180) result.position = {lat:data.latitude,lng:data.longitude};
        const date = String(data.DateTimeOriginal || data.CreateDate || '');
        const match = date.match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
        if (match) {
            const [,y,m,d,h,min,sec='00'] = match, check = new Date(Date.UTC(+y,+m-1,+d,+h,+min,+sec));
            if (+y >= 1000 && check.getUTCFullYear() === +y && check.getUTCMonth() === +m-1 && check.getUTCDate() === +d && +h < 24 && +min < 60 && +sec < 60) result.recordedAt = `${y}-${m}-${d}T${h}:${min}`;
        }
        return result;
    };
    const read = file => { if (!cache.has(file)) cache.set(file,parse(file)); return cache.get(file); };
    window.recordingMapPhotoMetadata = {read};
})();

function getText(file){
    return new Promise((resolve,reject)=>{
        const reader = new FileReader()
        reader.onload = () =>{
            resolve(reader.result)
        }

        reader.onerror = () =>{
            reject(reader.error)
        }
        reader.readAsText(file,'UTF-8')
    })
}

function getDataUrl(file){
    return new Promise((resolve,reject)=>{
        const reader = new FileReader()
        reader.onload = () =>{
            resolve(reader.result)
        }
        reader.onerror = () =>{
            reject(reader.error)
        }
        reader.readAsDataURL(file)
    })
}

async function compressImage(file, targetSize = 300 * 1024) {
    return new Promise(async (resolve, reject) => {
        console.log(file)
        if (!file) {
            reject(new Error('No file provided'));
            return;
        }

        const img = new Image();
        img.src = URL.createObjectURL(file);
        img.onload = async () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            // 设置画布大小
            canvas.width = img.width;
            canvas.height = img.height;

            // 绘制图像到画布上
            ctx.drawImage(img, 0, 0, img.width, img.height);

            // 初始质量设置
            // let minQuality = 0.1;
            // let maxQuality = 1.0;
            // let currentQuality = (minQuality + maxQuality) / 2;

            // 初始质量设置
            let quality = 1.0; // 开始时以最高质量进行尝试

            while (quality > 0.2) { // 当质量降至5%时停止尝试
                const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
                if (blob.size <= targetSize) {
                    const compressedFile = new File([blob], file.name, {type: "image/jpeg"});
                    resolve(compressedFile);
                    return;
                }

                quality -= 0.1; // 每次迭代减少5%的质量
            }


            // 二分查找质量参数
            // while (true) {
            //     const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', currentQuality));
            //     if (blob.size < targetSize) {
            //         if (maxQuality - minQuality <= 0.01) break; // 达到足够精度
            //         minQuality = currentQuality;
            //     } else {
            //         maxQuality = currentQuality;
            //     }
            //     currentQuality = (minQuality + maxQuality) / 2;
            //     console.log(blob)
            // }

            // 最终压缩

            const finalBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.2));
            console.log(finalBlob)
            const compressedFile = new File([finalBlob], file.name, {type: "image/jpeg"});
            resolve(compressedFile);
        };
        img.onerror = reject;
    });
}



export { getText , getDataUrl ,compressImage}
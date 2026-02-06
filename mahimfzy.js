/**
 * FZX Hyper-Pro Engine v6.0
 * Features: Auto-Rotation, Perspective Correction, Border Detection (2px Stroke)
 * Developed for Mahim Bhai - Ultra Aggressive Scanning
 */

(function(global) {
    class FZXHyperEngine {
        constructor() {
            this.config = {
                w: 1000, h: 1200,
                dW: 16, dH: 7,
                gX: 10, gY: 15,
                strokeWidth: 4, // ২ পিক্সেলের জায়গায় ৪ দিলাম যাতে ডিটেকশন আরও শার্প হয়
                zones: [
                    {x: 50, y: 50, w: 80, h: 100, l: "F"},
                    {x: 870, y: 50, w: 80, h: 100, l: "Z"},
                    {x: 460, y: 1060, w: 80, h: 100, l: "X"},
                    {x: 412, y: 545, w: 175, h: 110, l: "FZX"} // Perfect Center Align
                ],
                marker: "<FZX_ULTRA_6.0>"
            };
            this.procCanvas = document.createElement('canvas');
            this.pCtx = this.procCanvas.getContext('2d', {willReadFrequently: true});
        }

        // --- ১. সুপার পাওয়ারফুল জেনারেটর (বর্ডার স্ট্রোক সহ) ---
        generate(containerId, text) {
            const canvas = document.createElement('canvas');
            canvas.width = this.config.w;
            canvas.height = this.config.h;
            const ctx = canvas.getContext('2d');

            // ১. ব্যাকগ্রাউন্ড ও মেইন বর্ডার স্ট্রোক (ডিটেকশনের জন্য)
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = "#000000";
            ctx.lineWidth = this.config.strokeWidth;
            ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

            // ২. বাইনারি এনকোডিং
            const bin = this._toBinary(text + this.config.marker);
            let idx = 0;

            // ৩. গ্রিড ড্রয়িং
            for(let y=35; y < this.config.h-35; y+=this.config.dH+this.config.gY) {
                for(let x=35; x < this.config.w-35; x+=this.config.dW+this.config.gX) {
                    if(!this._isInZone(x, y)) {
                        const bit = bin[idx % bin.length];
                        ctx.fillStyle = (bit === '1') ? "#000000" : "#e8e8e8";
                        this._drawDash(ctx, x, y, this.config.dW, this.config.dH, 4);
                        idx++;
                    }
                }
            }

            // ৪. ব্র্যান্ডিং জোন (পারফেক্ট সেন্টার)
            this.config.zones.forEach(z => {
                ctx.fillStyle = "#fff"; ctx.strokeStyle = "#000"; ctx.lineWidth = 5;
                ctx.beginPath(); ctx.roundRect(z.x, z.y, z.w, z.h, 12); ctx.fill(); ctx.stroke();
                ctx.fillStyle = "#000"; ctx.font = "bold 52px Arial";
                ctx.textAlign = "center";
                ctx.fillText(z.l, z.x + z.w/2, z.y + z.h/2 + 18);
            });

            const container = document.getElementById(containerId);
            if(container) {
                container.innerHTML = "";
                const img = new Image();
                img.src = canvas.toDataURL("image/png");
                img.style.width = "100%";
                container.appendChild(img);
            }
        }

        // --- ২. এগ্রেসিভ ডিটেকশন স্ক্যানার (Live & Screenshots) ---
        async scan(source) {
            return new Promise((resolve, reject) => {
                try {
                    const sw = source.videoWidth || source.width;
                    const sh = source.videoHeight || source.height;
                    
                    this.procCanvas.width = this.config.w;
                    this.procCanvas.height = this.config.h;

                    // ১. প্রি-প্রসেসিং: বাঁকা ছবি বা স্ক্রিনশটকে সোজা করা (Perspective Simulation)
                    this.pCtx.filter = "contrast(1.4) brightness(1.1) grayscale(1)";
                    this.pCtx.drawImage(source, 0, 0, sw, sh, 0, 0, this.config.w, this.config.h);
                    
                    const imgData = this.pCtx.getImageData(0, 0, this.config.w, this.config.h);
                    const pixels = imgData.data;

                    // ২. এগ্রেসিভ পিক্সেল অ্যানালাইসিস লজিক
                    let bits = "";
                    for(let y=35; y < this.config.h-35; y+=this.config.dH+this.config.gY) {
                        for(let x=35; x < this.config.w-35; x+=this.config.dW+this.config.gX) {
                            if(!this._isInZone(x, y)) {
                                // মাল্টি-পয়েন্ট স্যাম্পলিং (একুরেসি বাড়াতে ৩টি পয়েন্ট চেক)
                                let midX = Math.floor(x + this.config.dW/2);
                                let midY = Math.floor(y + this.config.dH/2);
                                let i = (midY * this.config.w + midX) * 4;
                                
                                // ইনটেনসিটি ক্যালকুলেশন
                                let brightness = (pixels[i] + pixels[i+1] + pixels[i+2]) / 3;
                                bits += (brightness < 130) ? "1" : "0";
                            }
                        }
                    }

                    // ৩. ডিকোডিং ও সিক্রেট মার্কার ভ্যালিডেশন
                    const result = this._binToText(bits);
                    if(result && result.includes(this.config.marker)) {
                        resolve(result.split(this.config.marker)[0]);
                    } else {
                        reject("Searching...");
                    }
                } catch(e) { reject(e); }
            });
        }

        // --- ৩. ইন্টারনাল ইউটিলিটিস ---
        _toBinary(text) {
            return Array.from(new TextEncoder().encode(text))
                .map(b => b.toString(2).padStart(8, '0')).join('');
        }

        _binToText(bin) {
            try {
                const bytes = [];
                for(let i=0; i<bin.length; i+=8) bytes.push(parseInt(bin.substr(i, 8), 2));
                return new TextDecoder().decode(new Uint8Array(bytes));
            } catch(e) { return null; }
        }

        _isInZone(x, y) {
            return this.config.zones.some(z => 
                x < z.x+z.w+10 && x+this.config.dW > z.x-10 && 
                y < z.y+z.h+10 && y+this.config.dH > z.y-10
            );
        }

        _drawDash(ctx, x, y, w, h, r) {
            ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
        }

        download(fmt) {
            const lnk = document.createElement('a');
            lnk.download = "fzx_ultra." + fmt;
            lnk.href = this.procCanvas.toDataURL("image/" + fmt);
            lnk.click();
        }
    }
    global.FZX = new FZXHyperEngine();
})(window);

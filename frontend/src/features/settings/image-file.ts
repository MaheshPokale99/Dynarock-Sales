export interface ImageLimits {
    maxWidth: number;
    maxHeight: number;
    square?: boolean;
    type: "image/png" | "image/jpeg";
}

const load = (file: File) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
            URL.revokeObjectURL(url);
            resolve(image);
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("That file isn’t an image we can read."));
        };
        image.src = url;
    });

export async function imageDataUrl(file: File, { maxWidth, maxHeight, square, type }: ImageLimits): Promise<string> {
    const image = await load(file);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context || !image.naturalWidth) throw new Error("That file isn’t an image we can read.");
    if (square) {
        const side = Math.min(image.naturalWidth, image.naturalHeight);
        canvas.width = maxWidth;
        canvas.height = maxWidth;
        context.drawImage(
            image,
            (image.naturalWidth - side) / 2,
            (image.naturalHeight - side) / 2,
            side,
            side,
            0,
            0,
            maxWidth,
            maxWidth,
        );
    } else {
        const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
    return canvas.toDataURL(type, 0.88);
}

export async function compressImage(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error(
      'Choose a JPEG, PNG, or WebP image. Export HEIC photos as JPEG first.',
    );
  if (file.size > 20 * 1024 * 1024)
    throw new Error('Choose an image smaller than 20 MB.');
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });
  try {
    if (bitmap.width * bitmap.height > 40_000_000)
      throw new Error('Choose an image under 40 megapixels.');
    const ratio = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare this image.');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const encoded = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) =>
          b ? resolve(b) : reject(new Error('Could not compress this image.')),
        'image/webp',
        0.92,
      ),
    );
    // Preserve original pixels when compression would increase size.
    const output = ratio === 1 && file.size < encoded.size ? file : encoded;
    if (output.size > 5 * 1024 * 1024)
      throw new Error('This image is still over 5 MB. Try a smaller image.');
    return output;
  } finally {
    bitmap.close();
  }
}

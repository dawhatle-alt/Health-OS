// Re-encode on the device so camera metadata is discarded and the upload fits a single request.
export async function prepare(file: File) {
  if (file.type === 'application/pdf') {
    if (file.size > 3000000) throw Error('Choose a PDF up to 3 MB.');
    return { file, preview: '' };
  }
  if (file.size > 30000000 || !/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type))
    throw Error('Use a camera photo, JPEG, PNG or screenshot up to 30 MB.');
  const bitmap = new window.Image();
  const url = URL.createObjectURL(file);
  try {
    bitmap.src = url;
    await bitmap.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1920 / Math.max(bitmap.naturalWidth, bitmap.naturalHeight));
    canvas.width = Math.max(1, Math.round(bitmap.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(bitmap.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.84));
    if (!jpeg || jpeg.size > 3000000) throw Error();
    const preview = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(jpeg);
    });
    return { file: new File([jpeg], 'photo.jpg', { type: 'image/jpeg' }), preview };
  } catch { throw Error('Could not open this image. Try a screenshot or a smaller JPEG.'); }
  finally { URL.revokeObjectURL(url); }
}

/** Campo de arquivo e galeria de fotos, iguais em todo o portal (P8 e P9). */
export const uploadFieldPt = {
  "uploadField.uploading": "Enviando o arquivo… {percent}%",
  "uploadField.ready": "Pronto para enviar:",
  "uploadField.failed": "O arquivo não subiu. Escolha de novo.",
  "uploadField.stale":
    "O portal foi atualizado. Recarregue a página e escolha o arquivo de novo.",
  "uploadField.tooBig": "Arquivo acima de {max} MB. Envie um menor.",
  "uploadField.notVideo":
    "Aqui só entra vídeo (MP4, MOV ou WebM). Escolha um vídeo.",
  "uploadField.camera": "Tirar foto",
  "photoTap.title": "Fotos",
  "photoTap.close": "Fechar",
  "photoTap.open": "Abrir em tamanho real",
  "photoTap.count": "{n} foto(s)",
} as const;

export const uploadFieldEn: Record<keyof typeof uploadFieldPt, string> = {
  "uploadField.uploading": "Uploading the file… {percent}%",
  "uploadField.ready": "Ready to send:",
  "uploadField.failed": "The file did not upload. Choose it again.",
  "uploadField.stale":
    "The portal was updated. Reload the page and choose the file again.",
  "uploadField.tooBig": "File over {max} MB. Send a smaller one.",
  "uploadField.notVideo":
    "Only a video goes here (MP4, MOV or WebM). Choose a video.",
  "uploadField.camera": "Take photo",
  "photoTap.title": "Photos",
  "photoTap.close": "Close",
  "photoTap.open": "Open full size",
  "photoTap.count": "{n} photo(s)",
};

export const uploadFieldZh: Record<keyof typeof uploadFieldPt, string> = {
  "uploadField.uploading": "正在上传文件… {percent}%",
  "uploadField.ready": "准备发送：",
  "uploadField.failed": "文件上传失败，请重新选择。",
  "uploadField.stale": "系统已更新。请刷新页面后重新选择文件。",
  "uploadField.tooBig": "文件超过 {max} MB，请上传较小的文件。",
  "uploadField.notVideo": "此处只能上传视频（MP4、MOV 或 WebM）。请选择视频。",
  "uploadField.camera": "拍照",
  "photoTap.title": "图片",
  "photoTap.close": "关闭",
  "photoTap.open": "查看原图",
  "photoTap.count": "{n} 张图片",
};

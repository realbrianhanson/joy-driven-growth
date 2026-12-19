export const invitations = [
  { title: "First request", body: "It was great working with you. Would you share a few words about your experience? I’d appreciate your honest feedback." },
  { title: "Follow-up", body: "If you haven’t had a chance yet, I’d still love to hear how things went. A quick note about what worked or what we could improve would help." },
  { title: "Results", body: "What’s changed since we worked together? If you’re open to sharing your experience, I’d love to hear what it was like before and how things are going now." },
];

export function invitationText(preset: number, firstName: string, link: string) {
  return ['Hi' + (firstName.trim() ? ' ' + firstName.trim() : '') + ',', invitations[preset].body, link, 'Thank you!'].join('\n\n');
}

/** Render a high-resolution 5 × 7 counter sign without sending the URL or QR code to a print service. */
export async function downloadSign(qr: string, link: string, slug: string) {
  const image = new Image();
  image.src = qr;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1500;
  canvas.height = 2100;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 1500, 2100);
  context.fillStyle = "#103B31";
  context.textAlign = "center";
  context.font = "600 110px sans-serif";
  context.fillText("How did we do?", 750, 310);
  context.font = "52px sans-serif";
  context.fillText("Scan to share your experience", 750, 445);
  context.drawImage(image, 150, 500);
  context.font = "44px sans-serif";
  const address = link.replace(/^https?:\/\//, "");
  if (context.measureText(address).width < 1300) context.fillText(address, 750, 1820);
  else {
    const start = address.lastIndexOf("/") + 1;
    context.fillText(address.slice(0, start), 750, 1780, 1300);
    context.fillText(address.slice(start), 750, 1840, 1300);
  }
  const download = document.createElement("a");
  download.href = canvas.toDataURL("image/png");
  download.download = slug + "-counter-sign.png";
  download.click();
}

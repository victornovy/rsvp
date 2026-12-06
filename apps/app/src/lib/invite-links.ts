/** Link pessoal de um convite (modo lista). Seguro para client e servidor. */
export function inviteUrl(appUrl: string, guestToken: string) {
  return `${appUrl}/c/${guestToken}`;
}

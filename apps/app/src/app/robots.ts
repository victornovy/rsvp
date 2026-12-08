import type { MetadataRoute } from "next";

/**
 * O app não é indexado (noindex no layout + Disallow aqui). A única
 * exceção é o robô de anúncios do AdSense (`Mediapartners-Google`), que lê
 * a página do convidado (`/e/`) só para escolher anúncios relacionados ao
 * conteúdo; ele não indexa nada na busca. O convite pessoal (`/c/`) fica
 * de fora porque mostra o nome do convidado.
 *
 * Um robô usa só o grupo mais específico que o cita, então o grupo
 * `Mediapartners-Google` precisa repetir o `disallow: "/"`.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "Mediapartners-Google", allow: "/e/", disallow: "/" },
      { userAgent: "*", disallow: "/" },
    ],
  };
}

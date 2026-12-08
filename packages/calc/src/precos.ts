/**
 * Preços médios de referência (varejo, capitais do Sudeste) usados para a
 * estimativa de custo. São uma ordem de grandeza para o organizador planejar,
 * não cotação: cada página mostra a data abaixo junto do custo. Ao revisar os
 * valores, atualize PRECOS_REFERENCIA.
 */
export const PRECOS_REFERENCIA = "dez/2026";

export const PRECOS = {
  // Carnes (R$/kg)
  carneBovinaKg: 52,
  carneSuinaKg: 29,
  frangoKg: 22,
  linguicaKg: 26,
  // Acompanhamentos do churrasco
  paoDeAlhoPacote5: 16, // pacote com 5 unidades
  queijoCoalhoPacote7: 32, // pacote com 7 espetos
  farofaPacote500g: 9,
  vinagreteKg: 14, // ingredientes (tomate, cebola, pimentão)
  salGrossoPacote1kg: 5,
  carvaoSaco3kg: 22,
  carvaoSaco5kg: 32,
  // Bebidas
  cervejaLata350: 3.8,
  destiladoGarrafa1L: 55,
  refrigeranteGarrafa2L: 9,
  aguaGarrafa1500: 3.5,
  sucoCaixa1L: 8,
  geloSaco5kg: 15,
  espumanteGarrafa750: 45,
  // Festa e buffet
  salgadoCento: 75,
  docinhoCento: 95,
  boloKg: 75,
  bemCasadoUn: 4.5,
  proteinaKg: 55, // prato principal do jantar
  acompanhamentoKg: 16, // arroz, massa, batatas
  saladaKg: 20,
  // Descartáveis (pacote de 50 / de 100)
  copoPacote50: 6,
  copoPacote100: 10,
  pratinhoPacote50: 9,
  pratinhoPacote100: 16,
  guardanapoPacote50: 3,
  guardanapoPacote100: 5,
  garfinhoPacote50: 6,
  garfinhoPacote100: 10,
  sacoDeLixoPacote10: 9,
} as const;

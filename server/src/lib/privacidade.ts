/*
 * privacidade.ts · Na demonstração pública (DEMO=1) as senhas de exemplo são abertas: quem entra com elas vê os pedidos.
 * Por isso os dados de quem compra são trocados antes de gravar; ficam só o primeiro nome, a cidade e a UF.
 */
type Entrega = { customerName: string; email: string; phone: string; cep: string; street: string; number: string; district: string };

/* Só o primeiro nome. */
export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0];

/* Troca o que identifica a pessoa por texto fixo e mantém o resto do pedido. */
export function ocultarEntrega<T extends Entrega>(pedido: T): T {
  return {
    ...pedido,
    customerName: primeiroNome(pedido.customerName),
    email: "oculto@demonstracao.invalid",
    phone: "00000000000",
    cep: `${pedido.cep.slice(0, 5)}000`,
    street: "Endereço oculto na demonstração",
    number: "s/n",
    district: "Bairro oculto",
  };
}
/* fim de privacidade.ts */

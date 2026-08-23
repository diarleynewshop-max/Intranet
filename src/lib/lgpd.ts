/**
 * Utilitários de Privacidade e Conformidade com a LGPD (Lei 13.709/2018)
 * Mascaramento de dados pessoais e sensíveis para colaboradores sem privilégio administrativo.
 */

/**
 * Mascara o CPF para usuários sem privilégio de DP/RH.
 * Exemplo de saída mascarada: "***.456.789-**"
 */
export function maskCPF(cpf: string | null | undefined, isFullAuthorized: boolean = false): string {
  if (!cpf) return 'Não informado';
  const clean = cpf.replace(/\D/g, '');
  if (clean.length !== 11) return '***.***.***-**';

  if (isFullAuthorized) {
    return `${clean.slice(0, 3)}.${clean.slice(3, 6)}.${clean.slice(6, 9)}-${clean.slice(9, 11)}`;
  }

  // Mascaramento preservando apenas dígitos centrais para conferência segura
  return `***.${clean.slice(3, 6)}.${clean.slice(6, 9)}-**`;
}

/**
 * Mascara endereços de e-mail pessoais.
 * Exemplo: "d***y@empresa.com.br"
 */
export function maskEmail(email: string | null | undefined, isFullAuthorized: boolean = false): string {
  if (!email) return '-';
  if (isFullAuthorized) return email;

  const [user, domain] = email.split('@');
  if (!domain) return '•••••@••••';

  if (user.length <= 2) {
    return `${user.charAt(0)}*@${domain}`;
  }

  return `${user.charAt(0)}***${user.charAt(user.length - 1)}@${domain}`;
}

/**
 * Mascara números de telefone / WhatsApp.
 * Exemplo: "(11) 9****-5678"
 */
export function maskPhone(phone: string | null | undefined, isFullAuthorized: boolean = false): string {
  if (!phone) return '-';
  if (isFullAuthorized) return phone;

  const clean = phone.replace(/\D/g, '');
  if (clean.length < 10) return '(••) •••••-••••';

  const ddd = clean.slice(0, 2);
  const end = clean.slice(-4);
  return `(${ddd}) 9****-${end}`;
}

/**
 * Mascara valores monetários e salários.
 * Exemplo: "R$ ••••••"
 */
export function maskCurrency(
  value: number | null | undefined,
  isFullAuthorized: boolean = false,
  fallback: string = 'R$ ••••••'
): string {
  if (value === null || value === undefined) return 'R$ 0,00';
  if (isFullAuthorized) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  }
  return fallback;
}

/**
 * Mascara dados bancários (agência e conta).
 * Exemplo: "Ag: •••• / CC: ••••8-9"
 */
export function maskBankDetails(
  agency?: string | null,
  account?: string | null,
  isFullAuthorized: boolean = false
): string {
  if (isFullAuthorized) {
    return `Ag: ${agency || '-'} / CC: ${account || '-'}`;
  }
  const cleanAccount = account ? account.slice(-3) : '**';
  return `Ag: •••• / CC: ••••${cleanAccount}`;
}

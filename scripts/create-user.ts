// Cria um usuário operador (dono, gerente ou cambista) no banco configurado em DATABASE_URL.
// Uso: npx tsx --env-file=.env scripts/create-user.ts
// Defina no .env: OPERATOR_USERNAME, OPERATOR_PASSWORD, OPERATOR_NAME, OPERATOR_ROLE, OPERATOR_BALANCE
import { db, pool } from '@/db';
import { users } from '@/db/schema';
import { hashPassword } from '@/lib/auth';

async function main() {
  const username = (process.env.OPERATOR_USERNAME || process.env.USERNAME || '').trim().toLowerCase();
  const password = process.env.OPERATOR_PASSWORD || process.env.PASSWORD || '';
  const name = (process.env.OPERATOR_NAME || process.env.NAME || 'Operador Prime').trim();
  const rawRole = (process.env.OPERATOR_ROLE || process.env.ROLE || 'cambista').trim();
  const allowed = ['owner', 'manager', 'cambista'] as const;
  const role: (typeof allowed)[number] = allowed.includes(rawRole as (typeof allowed)[number])
    ? (rawRole as (typeof allowed)[number])
    : 'cambista';
  const balance = process.env.OPERATOR_BALANCE || process.env.BALANCE || '0';

  if (!username || !password) {
    throw new Error('Defina OPERATOR_USERNAME e OPERATOR_PASSWORD no .env');
  }
  if (password.length < 6) {
    throw new Error('A senha deve ter ao menos 6 caracteres.');
  }

  const [user] = await db
    .insert(users)
    .values({ username, name, passwordHash: hashPassword(password), role, balance })
    .onConflictDoNothing()
    .returning({ id: users.id, username: users.username, role: users.role });

  if (!user) {
    console.log('Usuário já existe:', username);
  } else {
    console.log('Usuário criado:', user);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

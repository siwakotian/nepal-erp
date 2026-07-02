import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SUPERADMIN_EMAIL ?? 'superadmin@local.erp';
  const password = process.env.SUPERADMIN_PASSWORD ?? 'ChangeMe123!';

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error(`Superadmin user not found: ${email}`);
  }

  await prisma.user.update({
    where: { email },
    data: {
      active: true,
      isSuperadmin: true,
      passwordHash: await bcrypt.hash(password, 10),
      refreshHash: null,
    },
  });

  console.log(`Superadmin password reset for ${email}`);
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

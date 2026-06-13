import { PrismaClient } from '@prisma/client';
import { Logger } from '@nestjs/common';

const prisma = new PrismaClient();
const logger = new Logger('WalletMigration');

async function createWalletsForExistingUsers() {
  try {
    logger.log('Starting wallet creation for existing users...');

    // Find all users who don't have a wallet
    const usersWithoutWallets = await prisma.user.findMany({
      where: {
        wallet: null,
      },
      select: {
        id: true,
        email: true, // Optional: for logging purposes
      },
    });

    logger.log(`Found ${usersWithoutWallets.length} users without wallets`);

    // Create wallets for each user
    let createdCount = 0;
    let errorCount = 0;

    for (const user of usersWithoutWallets) {
      try {
        await prisma.wallet.create({
          data: {
            user_id: user.id,
            // All Decimal fields will use default values from schema
            currency: 'usd',
          },
        });
        
        createdCount++;
        
        // Optional: log every 100th creation
        if (createdCount % 100 === 0) {
          logger.log(`Created ${createdCount} wallets so far...`);
        }
      } catch (error) {
        errorCount++;
        logger.error(`Failed to create wallet for user ${user.id}: ${error.message}`);
      }
    }

    logger.log(`Migration completed!`);
    logger.log(`Successfully created: ${createdCount} wallets`);
    logger.log(`Failed: ${errorCount} users`);
    
    // Verify the results
    const totalUsers = await prisma.user.count();
    const usersWithWallets = await prisma.user.count({
      where: {
        wallet: {
          isNot: null,
        },
      },
    });

    logger.log(`Total users: ${totalUsers}`);
    logger.log(`Users with wallets: ${usersWithWallets}`);
    logger.log(`Users without wallets: ${totalUsers - usersWithWallets}`);

  } catch (error) {
    logger.error(`Migration failed: ${error.message}`);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the script
if (require.main === module) {
  createWalletsForExistingUsers()
    .then(() => {
      logger.log('Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Script failed:', error);
      process.exit(1);
    });
}

export { createWalletsForExistingUsers };
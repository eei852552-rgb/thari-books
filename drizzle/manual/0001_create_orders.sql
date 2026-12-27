CREATE TABLE `orders` (
  `id` int NOT NULL AUTO_INCREMENT,
  `orderNumber` varchar(24) NOT NULL,
  `bookId` varchar(120) NOT NULL,
  `bookTitle` varchar(255) NOT NULL,
  `priceKyat` int NOT NULL,
  `buyerName` varchar(120) NOT NULL,
  `contactPhone` varchar(40) NOT NULL,
  `paymentMethod` enum('wavepay') NOT NULL DEFAULT 'wavepay',
  `paymentTransactionId` varchar(120),
  `transferNote` varchar(255),
  `status` enum('pending_payment','payment_review','paid','rejected','fulfilled') NOT NULL DEFAULT 'pending_payment',
  `adminNote` varchar(500),
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `orders_id` PRIMARY KEY(`id`),
  CONSTRAINT `orders_orderNumber_unique` UNIQUE(`orderNumber`)
);

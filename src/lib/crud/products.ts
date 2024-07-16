import prisma from "../prisma";

export const getProductById = async (id: string) => {
  const product = await prisma.product.findUnique({
    where: {
      id,
    },
  });

  return product;
};

export const getProducts = async () => {
  const products = await prisma.product.findMany({});

  return products;
};

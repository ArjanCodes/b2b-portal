import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const getProductById = async (id: string) => {
  const product = await prisma.product.findUnique({
    where: {
      id,
    },
  });

  return product;
};

export const getProductByStripeId = async (stripeProductId: string) => {
  const product = await prisma.product.findUnique({
    where: {
      stripeProductId,
    },
  });

  return product;
};

export const getProducts = async (select?: Prisma.ProductSelect) => {
  const products = await prisma.product.findMany({
    select,
  });

  return products;
};

export const searchProducts = async (where: Prisma.ProductWhereInput) => {
  const products = await prisma.product.findMany({
    where,
  });

  return products;
};

export const createProduct = async (data: Prisma.ProductCreateInput) => {
  const product = await prisma.product.create({
    data,
  });

  return product;
};

export const updateProductById = async (
  id: string,
  data: Prisma.XOR<
    Prisma.ProductUpdateInput,
    Prisma.ProductUncheckedUpdateInput
  >,
) => {
  const product = await prisma.product.update({
    where: { id },
    data,
  });

  return product;
};

export const deleteProductById = async (id: string) => {
  const product = await prisma.product.delete({
    where: { id },
  });

  return product;
};

import { Prisma } from "@prisma/client";
import db from "../db";

export const getProductById = async (id: string) => {
  const product = await db.product.findUnique({
    where: {
      id,
    },
  });

  return product;
};

export const getProductByStripeId = async (stripeProductId: string) => {
  const product = await db.product.findUnique({
    where: {
      stripeProductId,
    },
  });

  return product;
};

export const getProducts = async (select?: Prisma.ProductSelect) => {
  const products = await db.product.findMany({
    select,
  });

  return products;
};

export const searchProducts = async (where: Prisma.ProductWhereInput) => {
  const products = await db.product.findMany({
    where,
  });

  return products;
};

export const createProduct = async (data: Prisma.ProductCreateInput) => {
  const product = await db.product.create({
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
  const product = await db.product.update({
    where: { id },
    data,
  });

  return product;
};

export const deleteProductById = async (id: string) => {
  const product = await db.product.delete({
    where: { id },
  });

  return product;
};

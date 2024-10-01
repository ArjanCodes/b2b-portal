"use client";
import { Button } from "@/components/ui/button";
import { CardFooter } from "@/components/ui/card";
import { MinusIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type Props = {
  productId: string;
};

export const ProductCardFooter = (props: Props) => {
  const { productId } = props;

  const [quantity, setQuantity] = useState(0);

  const increment = () => {
    if (quantity < 100) {
      setQuantity(quantity + 1);
    }
  };
  const decrement = () => {
    if (quantity > 0) {
      setQuantity(quantity - 1);
    }
  };

  return (
    <CardFooter className="flex flex-col space-y-4">
      <div className="flex items-center space-x-4">
        <Button
          variant="outline"
          size="icon"
          onClick={decrement}
          disabled={quantity === 0}
        >
          <MinusIcon className="h-4 w-4" />
        </Button>
        <span className="text-xl font-semibold">{quantity}</span>
        <Button
          variant="outline"
          size="icon"
          onClick={increment}
          disabled={quantity === 100}
        >
          <PlusIcon className="h-4 w-4" />
        </Button>
      </div>
      <Button className="w-full" size="lg" asChild>
        <Link href={`/dashboard/products/${productId}/order?qty=${quantity}`}>
          Order Now
        </Link>
      </Button>
    </CardFooter>
  );
};

type Props = {
  params: { orderId: string };
};

const Page = async (props: Props) => {
  const {
    params: { orderId },
  } = props;

  return <div>{orderId}</div>;
};

export default Page;

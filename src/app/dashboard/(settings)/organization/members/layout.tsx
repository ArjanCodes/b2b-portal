import type React from "react";

type Props = {
  children: React.ReactNode;
  add: React.ReactNode;
};

const Layout = (props: Props) => {
  const { children, add } = props;

  return (
    <>
      {children}
      {add}
    </>
  );
};

export default Layout;

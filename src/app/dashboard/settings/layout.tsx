import React from "react";

type Props = {
  children: React.ReactNode;
  tfaModal: React.ReactNode;
  changeEmailModal: React.ReactNode;
};

const Layout = (props: Props) => {
  const { children, tfaModal, changeEmailModal } = props;

  return (
    <>
      {children}
      {tfaModal}
      {changeEmailModal}
    </>
  );
};

export default Layout;

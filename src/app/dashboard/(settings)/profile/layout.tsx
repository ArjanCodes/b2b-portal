import type React from "react";

type Props = {
  children: React.ReactNode;
  twoFactorDialog: React.ReactNode;
  changeEmailDialog: React.ReactNode;
};

const Layout = (props: Props) => {
  const { children, twoFactorDialog, changeEmailDialog } = props;

  return (
    <>
      {children}
      {twoFactorDialog}
      {changeEmailDialog}
    </>
  );
};

export default Layout;

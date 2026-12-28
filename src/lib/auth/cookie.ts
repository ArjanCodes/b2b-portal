import type { TimeSpan } from "@/lib/helpers/date";

export interface CookieAttributes {
  secure?: boolean;
  path?: string;
  domain?: string;
  sameSite?: "lax" | "strict" | "none";
  httpOnly?: boolean;
  maxAge?: number;
  expires?: Date;
}

export class CookieController {
  constructor(
    cookieName: string,
    baseCookieAttributes: CookieAttributes,
    cookieOptions?: {
      expiresIn?: TimeSpan;
    },
  ) {
    this.cookieName = cookieName;
    this.cookieExpiresIn = cookieOptions?.expiresIn ?? null;
    this.baseCookieAttributes = baseCookieAttributes;
  }

  public cookieName: string;

  private cookieExpiresIn: TimeSpan | null;
  private baseCookieAttributes: CookieAttributes;

  public createCookie(value: string): Cookie {
    return new Cookie(this.cookieName, value, {
      ...this.baseCookieAttributes,
      maxAge: this.cookieExpiresIn?.seconds(),
    });
  }

  public createBlankCookie(): Cookie {
    return new Cookie(this.cookieName, "", {
      ...this.baseCookieAttributes,
      maxAge: 0,
    });
  }
}

export class Cookie {
  constructor(name: string, value: string, attributes: CookieAttributes) {
    this.name = name;
    this.value = value;
    this.attributes = attributes;
  }

  public name: string;
  public value: string;
  public attributes: CookieAttributes;
}

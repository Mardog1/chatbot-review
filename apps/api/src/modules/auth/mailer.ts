import nodemailer from "nodemailer";

import type { Lang } from "../../i18n/lang.js";

const OTP_MAIL: Record<Lang, (code: string) => { subject: string; text: string }> = {
  mn: (code) => ({
    subject: `Баталгаажуулах код: ${code}`,
    text: `Таны баталгаажуулах код: ${code}\n\nКод 5 минут хүчинтэй. Хэрэв та бүртгүүлээгүй бол энэ захидлыг үл тоомсорлоно уу.`,
  }),
  en: (code) => ({
    subject: `Verification code: ${code}`,
    text: `Your verification code: ${code}\n\nThe code is valid for 5 minutes. If you didn't sign up, you can ignore this email.`,
  }),
  ja: (code) => ({
    subject: `認証コード：${code}`,
    text: `認証コード：${code}\n\nコードの有効期限は5分です。お心当たりのない場合は、このメールを無視してください。`,
  }),
  zh: (code) => ({
    subject: `验证码：${code}`,
    text: `你的验证码：${code}\n\n验证码5分钟内有效。如果你没有注册，请忽略这封邮件。`,
  }),
  ko: (code) => ({
    subject: `인증 코드: ${code}`,
    text: `인증 코드: ${code}\n\n코드는 5분 동안 유효합니다. 가입한 적이 없다면 이 메일을 무시하세요.`,
  }),
};

export interface Mailer {
  sendOtp(to: string, code: string, lang: Lang): Promise<void>;
}

export function createMailer(host: string, port: number, from: string): Mailer {
  const transport = nodemailer.createTransport({ host, port, secure: false });
  return {
    async sendOtp(to, code, lang) {
      await transport.sendMail({ from, to, ...OTP_MAIL[lang](code) });
    },
  };
}

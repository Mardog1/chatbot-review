import nodemailer from "nodemailer";

export interface Mailer {
  sendOtp(to: string, code: string): Promise<void>;
}

export function createMailer(host: string, port: number, from: string): Mailer {
  const transport = nodemailer.createTransport({ host, port, secure: false });
  return {
    async sendOtp(to, code) {
      await transport.sendMail({
        from,
        to,
        subject: `Баталгаажуулах код: ${code}`,
        text: `Таны баталгаажуулах код: ${code}\n\nКод 5 минут хүчинтэй. Хэрэв та бүртгүүлээгүй бол энэ захидлыг үл тоомсорлоно уу.`,
      });
    },
  };
}

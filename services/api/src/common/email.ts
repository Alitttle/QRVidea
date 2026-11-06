import nodemailer from 'nodemailer';
import { emailLogger } from './initLogger';
import config from '../config';

const emailConfig = config.emailConfig;

export async function sendMsgToEmail(options: {
  email: string;
  subject: string;
  html: string;
  type?: 'html' | 'text';
}) {
  const { email, subject, html, type = 'html' } = options;
  let obj = {};
  if (type === 'html') {
    obj = {
      from: `"${emailConfig.name}" <${emailConfig.user}>`,
      to: email,
      subject,
      html,
    };
  } else {
    obj = {
      from: `"${emailConfig.name}" <${emailConfig.user}>`,
      to: email,
      subject,
      text: html,
    };
  }

  const transporter = nodemailer.createTransport({
    host: emailConfig.SMTP,
    port: emailConfig.port ?? 25,
    secure: emailConfig.secure ?? false,
    auth: {
      user: emailConfig.user,
      pass: emailConfig.pass,
    },
  });

  const info = await transporter.sendMail(obj);

  emailLogger.info({ type: 'sendEmail', info, options });
  return info;
}

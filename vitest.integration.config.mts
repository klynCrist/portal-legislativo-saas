import { defineConfig } from 'vitest/config';
import { URLS_TESTE } from './packages/db/tests/ambiente.ts';

/**
 * Testes de integração: PostgreSQL real e descartável (embedded-postgres),
 * criado pelo global setup. Não precisa de Docker nem de banco instalado.
 */
export default defineConfig({
  test: {
    include: ['apps/**/*.integration.test.ts', 'packages/**/*.integration.test.ts'],
    exclude: ['**/node_modules/**', '**/.next/**'],
    globalSetup: ['packages/db/tests/global-setup.ts'],
    env: {
      DATABASE_URL: URLS_TESTE.app,
      DATABASE_URL_PLATAFORMA: URLS_TESTE.plataforma,
      DATABASE_URL_OWNER: URLS_TESTE.owner,
      BETTER_AUTH_SECRET: 'segredo-so-para-os-testes-de-integracao-000',
      BETTER_AUTH_URL: 'http://localhost:3000',
      // O par de desenvolvimento dos .env.example: a chave de consulta cifrada na fila de avisos.
      AVISOS_CHAVE_PUBLICA: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEArAp5RW6e2pO7h5lYkC4OcMlDFAdY+WUX0K9YhdXCB2Adv7lQRLVO/QRTjnIVXGk0hZ0gc1siT176Uou3sA8Keyk9YclpS84eSySEjh0FtuFqKTS1AooXcVRZ0DlRsn9MddaZzsv4W0tAkMsIdnQBS95RQ6DwhWMiCno2vsHYfHZ8jWBp/GfFuIAPTNLPHvis6C9U3sM3JquFUMHIYUtwdRNaG+FWJZ8Th6ZsKQ4iibBtIMHlFG2Mils8INuNwmC94/sm9tU30wVawETGpowwyiI4SC8M7oc2vLJAc/F5uxKAuCEDjyd6P20rZpKnreoUuQRhi2+ewzTU3bjGidLbIwIDAQAB',
      AVISOS_CHAVE_PRIVADA: 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCsCnlFbp7ak7uHmViQLg5wyUMUB1j5ZRfQr1iF1cIHYB2/uVBEtU79BFOOchVcaTSFnSBzWyJPXvpSi7ewDwp7KT1hyWlLzh5LJISOHQW24WopNLUCihdxVFnQOVGyf0x11pnOy/hbS0CQywh2dAFL3lFDoPCFYyIKeja+wdh8dnyNYGn8Z8W4gA9M0s8e+KzoL1Tewzcmq4VQwchhS3B1E1ob4VYlnxOHpmwpDiKJsG0gweUUbYyKWzwg243CYL3j+yb21TfTBVrARMamjDDKIjhILwzuhza8skBz8Xm7EoC4IQOPJ3o/bStmkqet6hS5BGGLb57DNNTduMaJ0tsjAgMBAAECggEASrV7pzqb8ihAQejGDEpry++iWPK94QNU/bL/epLyYLiNAqJrKIMhi39S96M0An7PJ4ytuFplglko1CrHOEW30/b7KFlKB/i4sAHqLDqPLjUiIEW6qyEjf/vUyrbxctWT8wIfpa1uqtp5bcc1ZBcJLxSabodXm10KvckHt/u+0oD9Vh8TQijuyXY6HDC2/hBOxujtSM4jCRmzOTnW04aks+YXJwgQxJgVSOCSkqvu1snHn8tKdjEvUB/TZv/JKBKM4XPNuwHY5l5Em6tzofYhvUSQyPW54xBKz6qid5fU0rFNJgAknt2RGl/J9rXLyI+g5CLn47lC5WlTrQH/nfZvBQKBgQDVpYmjgTq7QadsJyPBJvNVZ2XTMl1sna+UXWOHBIn01Ebwscr48NsFJHeCegRd0tPmVsiPEtoYNfD8q4QhHMhKRXbPHpdnQUcKVEw9hFpS7VQBvEVK4TkDSBoyaZ9DNOfLihBeKfJt4HhjD+66+F/0baIshAs/g40SJ/NcaM0ZlwKBgQDOJXdVGTrEoXKToGzoDAFuKP3kn5tq7nrUYw6Xz/HRGJOSBbZHXBgohNqNKl8v5krRY+tT/KQKpXqXjOFelqzQEn7T0ZtVpb4pVDo1CthjotixKjc59LX8FMSm6911xPdJspbZda9P2EDiPYA0YUcGzv6qZKGArGRqvPPIraUEVQKBgA3tLHusANgT/4XdR0df8pyukMSjk9Nws/FH5ST39sYu0DEAZeq0SJKdPe0TZxV2mLl7DrfE0tKhMYRG6eX+qk+tF4GIzPW+G5Ngy1d3OSwOrFswmpO2+rBsEskWeXs4B6QM6+Q3d8YRy8cpUrZ9WkPkoZ2lPdZ2DMwSLprnefchAoGBAKaIL8nIUuhsAFJwI+qlYDZs2QZrRbNxqjqPN0e+zfv73aL2CFXHeSCqip/FnhXk9YYIMSCtFJwhKFLrlVjDYiHI/zoAt3rOJTvf9hHJjBuZf3JHx0uDe8yDvoWWP1aXYqnfoutTnedjrK7Xvg0SlL1UVPizyKBZI9nygQIZ/RftAoGAAx9v8JLnIjUIy/jT22CggIyU4x8MmJuWG/BE4h7AK5NfyFv0hNKujKU4ht5xw/7l45QeWCVfejY3T5RhHGpaKY2n7fT16Vj8fs4JuEj3IBj6Rf+a6RzvREpIRs+WaMJLqv+X4Q2hhAD3UEbndLPTv0/wqtxdMLKAJliBae6+Tww=',
    },
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 180_000,
  },
});

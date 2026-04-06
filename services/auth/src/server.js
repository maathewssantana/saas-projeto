const fastify = require('fastify')({ logger: true });
const cors = require('@fastify/cors');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'seu_jwt_secret_super_secreto_aqui';

const start = async () => {
  await fastify.register(cors, {
    origin: true
  });

  const client = new Client({
    host: process.env.DB_HOST || 'postgres',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'saasuser',
    password: process.env.DB_PASSWORD || 'saaspassword123',
    database: process.env.DB_NAME || 'saasdb'
  });

  try {
    await client.connect();
    fastify.log.info('Conectado ao PostgreSQL com sucesso');
  } catch (err) {
    fastify.log.error('Erro ao conectar no PostgreSQL:', err);
    process.exit(1);
  }

  fastify.get('/health', async () => {
    return { status: 'ok', service: 'auth-service' };
  });

  fastify.get('/db-check', async () => {
    try {
      const result = await client.query('SELECT NOW()');
      return {
        status: 'ok',
        database: 'connected',
        time: result.rows[0].now
      };
    } catch (err) {
      fastify.log.error(err);
      return {
        status: 'error',
        database: 'disconnected',
        message: err.message
      };
    }
  });

  fastify.post('/register', async (request, reply) => {
    try {
      const { name, email, password } = request.body || {};

      if (!name || !email || !password) {
        return reply.code(400).send({
          error: 'name, email e password são obrigatórios'
        });
      }

      const existingUser = await client.query(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );

      if (existingUser.rows.length > 0) {
        return reply.code(409).send({
          error: 'Usuário já existe com esse email'
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const result = await client.query(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, name, email, created_at`,
        [name, email, passwordHash]
      );

      return reply.code(201).send({
        message: 'Usuário criado com sucesso',
        user: result.rows[0]
      });
    } catch (err) {
      fastify.log.error(err);
      return reply.code(500).send({
        error: 'Erro interno ao criar usuário'
      });
    }
  });

  fastify.post('/login', async (request, reply) => {
    try {
      const { email, password } = request.body || {};

      if (!email || !password) {
        return reply.code(400).send({
          error: 'email e password são obrigatórios'
        });
      }

      const result = await client.query(
        'SELECT * FROM users WHERE email = $1',
        [email]
      );

      if (result.rows.length === 0) {
        return reply.code(401).send({
          error: 'Credenciais inválidas'
        });
      }

      const user = result.rows[0];

      const passwordMatch = await bcrypt.compare(password, user.password_hash);

      if (!passwordMatch) {
        return reply.code(401).send({
          error: 'Credenciais inválidas'
        });
      }

      const token = jwt.sign(
        {
          sub: user.id,
          email: user.email,
          name: user.name
        },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      return reply.send({
        message: 'Login realizado com sucesso',
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email
        }
      });
    } catch (err) {
      fastify.log.error(err);
      return reply.code(500).send({
        error: 'Erro interno no login'
      });
    }
  });

  fastify.get('/me', async (request, reply) => {
    try {
      const authHeader = request.headers.authorization;

      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return reply.code(401).send({
          error: 'Token não informado'
        });
      }

      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET);

      return reply.send({
        user: decoded
      });
    } catch (err) {
      return reply.code(401).send({
        error: 'Token inválido ou expirado'
      });
    }
  });

  try {
    await fastify.listen({ port: 3001, host: '0.0.0.0' });
    fastify.log.info('Auth service rodando na porta 3001');
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();

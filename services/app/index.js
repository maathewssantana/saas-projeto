const Fastify = require('fastify')
const { Pool } = require('pg')

const app = Fastify({ logger: true })

app.addContentTypeParser('application/json', { parseAs: 'string' }, function (req, body, done) {
  try {
    done(null, JSON.parse(body))
  } catch (err) {
    err.statusCode = 400
    done(err, undefined)
  }
})

const db = new Pool({
  host: process.env.DB_HOST || 'postgres',
  port: 5432,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
})

// Middleware que valida o JWT consultando o Auth Service
async function authenticate(request, reply) {
  const auth = request.headers['authorization']
  if (!auth || !auth.startsWith('Bearer ')) {
    return reply.code(401).send({ error: 'Token não fornecido' })
  }

  const token = auth.split(' ')[1]

  try {
    const response = await fetch(`http://auth-service:3001/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (!response.ok) throw new Error('Token inválido')
    const data = await response.json()
    request.user = data.user
  } catch (err) {
    return reply.code(401).send({ error: 'Token inválido' })
  }
}

// Health check
app.get('/health', async () => ({
  status: 'ok',
  service: 'app-service'
}))

// Listar projetos do usuário logado
app.get('/projects', { preHandler: authenticate }, async (request) => {
  const result = await db.query(
    'SELECT * FROM projects WHERE user_id = $1 ORDER BY created_at DESC',
    [request.user.sub]
  )
  return { projects: result.rows }
})

// Criar projeto
app.post('/projects', { preHandler: authenticate }, async (request, reply) => {
  const { name, description } = request.body

  if (!name) return reply.code(400).send({ error: 'Nome é obrigatório' })

  const result = await db.query(
    'INSERT INTO projects (name, description, user_id) VALUES ($1, $2, $3) RETURNING *',
    [name, description || '', request.user.sub]
  )
  return reply.code(201).send({ project: result.rows[0] })
})

// Deletar projeto
app.delete('/projects/:id', { preHandler: authenticate }, async (request, reply) => {
  const { id } = request.params
  await db.query(
    'DELETE FROM projects WHERE id = $1 AND user_id = $2',
    [id, request.user.sub]
  )
  return { message: 'Projeto removido' }
})

// Criar tabela se não existir
async function init() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS projects (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      user_id INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `)
  console.log('Tabela projects pronta')
}

app.listen({ port: 3002, host: '0.0.0.0' }, async (err) => {
  if (err) { console.error(err); process.exit(1) }
  await init()
  console.log('App Service rodando na porta 3002')
})

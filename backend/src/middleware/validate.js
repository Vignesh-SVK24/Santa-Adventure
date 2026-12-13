function validateBody(schema) {
    return (req, res, next) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                ok: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid request payload',
                    details: result.error.issues.map(i => ({
                        path: i.path.join('.'),
                        message: i.message
                    }))
                }
            });
        }
        req.validatedBody = result.data;
        next();
    };
}

function validateQuery(schema) {
    return (req, res, next) => {
        const result = schema.safeParse(req.query);
        if (!result.success) {
            return res.status(400).json({
                ok: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid query parameters',
                    details: result.error.issues.map(i => ({
                        path: i.path.join('.'),
                        message: i.message
                    }))
                }
            });
        }
        req.validatedQuery = result.data;
        next();
    };
}

module.exports = {
    validateBody,
    validateQuery
};

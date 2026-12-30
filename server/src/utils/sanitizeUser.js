export function sanitizeUser(user) {
  if (!user) return null;

  return {
    id: user._id ? user._id.toString() : user.id,
    name: user.name,
    email: user.email,
    globalRole: user.globalRole,
    avatar: user.avatar || '',
    isActive: Boolean(user.isActive),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

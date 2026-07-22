drop policy if exists username_auth_rate_limits_service_role on private.username_auth_rate_limits;

create policy username_auth_rate_limits_service_role
on private.username_auth_rate_limits
for all
to service_role
using (true)
with check (true);

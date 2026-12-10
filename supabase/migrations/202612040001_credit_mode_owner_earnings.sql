-- Credit-mode owners pay the platform commission from their credit balance.
-- Keep that fee out of their booking earnings to avoid charging it twice.
create or replace function public.set_credit_mode_owner_earnings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_fee_mode text;
begin
  select o.fee_mode into selected_fee_mode
  from public.owners o
  where o.id = new.owner_id;

  if selected_fee_mode = 'credits' then
    if new.status = 'cancelled' then
      new.owner_earnings := public.agent_base_cancellation_fee(
        coalesce(new.cancel_fee_amount, 0),
        coalesce(new.total_price, 0),
        coalesce(new.agent_markup_total, 0)
      );
    else
      new.owner_earnings := greatest(0, coalesce(new.total_price, 0) - coalesce(new.agent_markup_total, 0));
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists zz_credit_mode_owner_earnings on public.bookings;
create trigger zz_credit_mode_owner_earnings
before insert or update of owner_id, status, total_price, agent_markup_total, cancel_fee_amount
on public.bookings
for each row execute function public.set_credit_mode_owner_earnings();

-- Correct existing credit-mode bookings as well as future ones. Commission
-- amounts remain intact because they are still used for credit ledger charges.
update public.bookings b
set owner_earnings = case
  when b.status = 'cancelled' then public.agent_base_cancellation_fee(
    coalesce(b.cancel_fee_amount, 0),
    coalesce(b.total_price, 0),
    coalesce(b.agent_markup_total, 0)
  )
  else greatest(0, coalesce(b.total_price, 0) - coalesce(b.agent_markup_total, 0))
end
from public.owners o
where o.id = b.owner_id
  and o.fee_mode = 'credits'
  and b.owner_earnings is distinct from case
    when b.status = 'cancelled' then public.agent_base_cancellation_fee(
      coalesce(b.cancel_fee_amount, 0),
      coalesce(b.total_price, 0),
      coalesce(b.agent_markup_total, 0)
    )
    else greatest(0, coalesce(b.total_price, 0) - coalesce(b.agent_markup_total, 0))
  end;

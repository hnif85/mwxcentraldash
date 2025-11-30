import { NextRequest, NextResponse } from 'next/server';
import { supabaseServerClient } from '@/lib/supabaseServer';

export async function GET(request: NextRequest) {
  try {
    const supabase = supabaseServerClient({ serviceRole: false });
    
    // Get search parameters from URL
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const sortOrder = searchParams.get('sort') === 'asc' ? 'asc' : 'desc'; // default desc
    const referral = searchParams.get('referral') || '';
    const referralNone = searchParams.get('referral_none') === 'true';
    const dateFrom = searchParams.get('date_from');
    const dateTo = searchParams.get('date_to');
    const subStatus = searchParams.get('sub_status'); // registered | active | warning | expired
    const eventId = searchParams.get('event_id');
    let eventGuidSet: Set<string> | null = null;
    
    // Calculate offset for pagination
    const offset = (page - 1) * limit;
    const useManualFilter = Boolean(eventId); // status is handled at the DB layer, event is still filtered manually
    const effectiveLimit = useManualFilter ? 10000 : limit;
    
    // Build query
    let query = supabase
      .from('customers_current')
      .select('guid, username, full_name, email, referal_code, status, created_at', { count: 'exact' });
    
    // Add search filter if provided
    if (search) {
      query = query.ilike('email', `%${search}%`);
    }

    // referral filters
    if (referralNone) {
      query = query.is('referal_code', null);
    } else if (referral) {
      query = query.eq('referal_code', referral);
    }

    // event filter via event_registrations
    if (eventId) {
      const regsRes = await supabase.from('event_registrations').select('customer_guid').eq('event_id', eventId);
      if (regsRes.error) {
        return NextResponse.json({ error: 'Failed to fetch event registrations' }, { status: 500 });
      }
      const regGuids = (regsRes.data || []).map((r) => r.customer_guid).filter(Boolean);
      if (regGuids.length === 0) {
        return NextResponse.json({
          customers: [],
          pagination: { page, limit, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
        });
      }
      eventGuidSet = new Set(regGuids);
    }

    // status filter (push down to Supabase to avoid client-side overfetch)
    if (subStatus) {
      const normalized = subStatus.toLowerCase();
      if (normalized === 'expired') {
        query = query.ilike('status', '%expired%');
      } else if (normalized === 'warning') {
        query = query.ilike('status', '%warning%');
      } else if (normalized === 'active') {
        query = query.ilike('status', 'active%');
      } else if (normalized === 'registered') {
        // include nulls as registered
        query = query.or('status.ilike.registered%,status.is.null');
      }
    }
    
    // date range filters
    if (dateFrom) {
      query = query.gte('created_at', new Date(dateFrom).toISOString());
    }
    if (dateTo) {
      const end = new Date(dateTo);
      // include the whole day
      end.setHours(23, 59, 59, 999);
      query = query.lte('created_at', end.toISOString());
    }
    
    // Add sorting
    query = query.order('created_at', { ascending: sortOrder === 'asc' });
    
    // Add pagination
    if (useManualFilter) {
      query = query.range(0, effectiveLimit - 1);
    } else {
      query = query.range(offset, offset + limit - 1);
    }
    
    const { data, error, count } = await query;
    
    if (error) {
      console.error('Supabase error:', error);
      return NextResponse.json(
        { error: 'Failed to fetch customers' },
        { status: 500 }
      );
    }
    
    // Get subscription count and derived status for each customer (active/expired/none)
    const guids = data?.map((customer) => customer.guid) || [];
    let subsByCustomer: Map<string, number> = new Map();
    let derivedStatusByCustomer: Map<string, "active" | "expired" | "none"> = new Map();
    let segmentByCustomer: Map<
      string,
      { segment: string | null; segment_changed_at: string | null }
    > = new Map();

    if (guids.length > 0) {
      const subsRes = await supabase
        .from("subscriptions_current")
        .select("customer_guid, status, expired_at")
        .in("customer_guid", guids);

      if (subsRes.data) {
        const now = Date.now();
        const statusAccumulator: Record<
          string,
          { hasAny: boolean; hasActive: boolean; hasExpired: boolean }
        > = {};

        subsRes.data.forEach((s) => {
          if (!s.customer_guid) return;
          const guid = s.customer_guid;
          const prev = subsByCustomer.get(guid) ?? 0;
          subsByCustomer.set(guid, prev + 1);

          const isActiveLabel = (s.status || "").toLowerCase().startsWith("active");
          const isExpiredDate = s.expired_at ? new Date(s.expired_at).getTime() < now : false;
          const currentlyActive = isActiveLabel && !isExpiredDate;

          const acc = statusAccumulator[guid] || { hasAny: false, hasActive: false, hasExpired: false };
          acc.hasAny = true;
          if (currentlyActive) {
            acc.hasActive = true;
          } else {
            acc.hasExpired = true; // treat everything else as expired (including inactive/expired)
          }
          statusAccumulator[guid] = acc;
        });

        // Derive final status per customer
        Object.entries(statusAccumulator).forEach(([guid, acc]) => {
          if (acc.hasActive) {
            derivedStatusByCustomer.set(guid, "active");
          } else if (acc.hasAny && acc.hasExpired) {
            derivedStatusByCustomer.set(guid, "expired");
          }
        });
      }
    }

    // Fetch latest segment (S1-S5) per customer_guid
    if (guids.length > 0) {
      const segRes = await supabase
        .from("customer_segments_latest")
        .select("customer_guid, segment, segment_changed_at")
        .in("customer_guid", guids);
      if (segRes.data) {
        segRes.data.forEach((row) => {
          if (!row.customer_guid) return;
          segmentByCustomer.set(row.customer_guid, {
            segment: row.segment as string | null,
            segment_changed_at: row.segment_changed_at as string | null,
          });
        });
      }
    }

    // Apply derived status filter (active/expired/none) using subscription data
    let filteredData = data || [];
    if (eventGuidSet) {
      filteredData = filteredData.filter((customer) => eventGuidSet!.has(customer.guid));
    }

    // Manual pagination when using event filter (since we fetched a larger set)
    let paginatedData = filteredData;
    let totalFiltered = count || 0;
    if (useManualFilter) {
      totalFiltered = filteredData.length;
      paginatedData = filteredData.slice(offset, offset + limit);
    }

    // Format response
    const customers =
      paginatedData?.map((customer) => {
        const seg = segmentByCustomer.get(customer.guid);
        const segment = seg?.segment || "s1";
        const segmentChangedAt = seg?.segment_changed_at || null;

        // Prefer derived status from subscriptions; if none, fallback to original status column
        let effectiveStatus = derivedStatusByCustomer.get(customer.guid) ?? null;
        if (!effectiveStatus && customer.status) {
          const lowered = (customer.status as string).toLowerCase();
          if (lowered.includes("active")) {
            effectiveStatus = "active";
          } else if (lowered.includes("expired")) {
            effectiveStatus = "expired";
          } else {
            effectiveStatus = "registered";
          }
        }
        if (!effectiveStatus) {
          effectiveStatus = "registered";
        }

        return {
          guid: customer.guid,
          username: customer.username,
          full_name: customer.full_name,
          email: customer.email,
          referal_code: customer.referal_code,
          status_effective: effectiveStatus,
          status_original: customer.status,
          subscription_count: subsByCustomer.get(customer.guid) ?? 0,
          created_at: customer.created_at,
          segment,
          segment_changed_at: segmentChangedAt,
        };
      }) || [];
    
    const totalBase = useManualFilter ? totalFiltered : count || 0;
    const totalPages = Math.ceil((totalBase || 0) / limit);
    
    return NextResponse.json({
      customers,
      pagination: {
        page,
        limit,
        total: totalBase || 0,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    });
    
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

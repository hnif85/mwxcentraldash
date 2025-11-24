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
    const sortOrder = searchParams.get('sort') || 'desc'; // default desc untuk newest first
    
    // Calculate offset for pagination
    const offset = (page - 1) * limit;
    
    // Build query
    let query = supabase
      .from('customers_current')
      .select('guid, username, full_name, email, referal_code, status, created_at', { count: 'exact' });
    
    // Add search filter if provided
    if (search) {
      query = query.ilike('email', `%${search}%`);
    }
    
    // Add sorting
    query = query.order('created_at', { ascending: sortOrder === 'asc' });
    
    // Add pagination
    query = query.range(offset, offset + limit - 1);
    
    const { data, error, count } = await query;
    
    if (error) {
      console.error('Supabase error:', error);
      return NextResponse.json(
        { error: 'Failed to fetch customers' },
        { status: 500 }
      );
    }
    
    // Get subscription count for each customer
    const guids = data?.map(customer => customer.guid) || [];
    let subsByCustomer: Map<string, number> = new Map();
    
    if (guids.length > 0) {
      const subsRes = await supabase
        .from('subscriptions_current')
        .select('customer_guid')
        .in('customer_guid', guids);
      
      if (subsRes.data) {
        subsByCustomer = new Map();
        subsRes.data.forEach((s) => {
          if (!s.customer_guid) return;
          const prev = subsByCustomer.get(s.customer_guid) ?? 0;
          subsByCustomer.set(s.customer_guid, prev + 1);
        });
      }
    }
    
    // Format response
    const customers = data?.map(customer => ({
      guid: customer.guid,
      username: customer.username,
      full_name: customer.full_name,
      email: customer.email,
      referal_code: customer.referal_code,
      status: customer.status,
      subscription_count: subsByCustomer.get(customer.guid) ?? 0,
      created_at: customer.created_at,
    })) || [];
    
    const totalPages = Math.ceil((count || 0) / limit);
    
    return NextResponse.json({
      customers,
      pagination: {
        page,
        limit,
        total: count || 0,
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

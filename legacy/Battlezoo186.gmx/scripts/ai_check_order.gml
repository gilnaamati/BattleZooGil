//input = patrol, output = patrol, ready, attacking, escaping

var m = argument0 //define variables

with obj_man_2
{
    if team = m.team
    {
        var captain = self.id;  
        var c_dist = point_distance(captain.x,captain.y,m.x,m.y)
    }
}

with m
{

    if current_order != "free"
    {
     
        if (state = "attacking" || state = "patrolling") 
        {
            if current_order = "pickup"  
            {
                if c_dist < pickup_order_range
                {            
                    state = "picking_up"
                }
                else
                {
                    current_order = "free";
                }
            }
            else if  current_order = "follow" 
            {
                if c_dist < follow_order_range
                {
                    state = "following"
                    
                }
                else
                {
                    current_order = "free";
                }
            }
            else
            {
                current_order = "free"
            }
        }       
        
        if state = "picking_up" && c_dist > pickup_order_range
        {
            //current_order = "free";
        }
                
        if state = "following" && c_dist > follow_leave_range
        {
            
            current_order = "free";
        }
        
        if c_dist > radar_range
        {
            trace(c_dist);
            current_order = "free";
        }
              
    }
    
    if (state = "following" || state = "picking_up") && current_order = "free"
    {
        state = "ready";   
    }
    
}
/*

m.x_patrol = captain.x
m.y_patrol = captain.y

var warp = m.warp;
var a_tar = point_direction(m.x,m.y,m.x_patrol,m.y_patrol);
var a_t_tar = compare_angles(m.image_angle,a_tar) ;
var d_tar = point_distance(m.x,m.y,m.x_patrol,m.y_patrol);

reset_controls(m);

if a_t_tar > 0 + m.t_accel_speed //turn to face target
{
m.left = true;
}
else if a_t_tar < 0 - m.t_accel_speed
{
m.right = true;
}

if abs(a_t_tar) < 5 //if pointed in right direction, accelerate.
{
    if m.speed < warp
    {
    m.up = true;
    }
}

if point_distance(x,y,captain.x,captain.y) > follow_leave_range
{
    current_order = "free"

}


/*
if ai_check_follow(m) = false
{
    m.up = false;
    m.state = "ready";

}

/*
with m
{
if hp < 0.5 * t_hp
m.state = "escaping";
}
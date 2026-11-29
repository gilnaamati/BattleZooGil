//input = patrol, output = patrol, ready, attacking, escaping

var m = argument0 //define variables

if m.x_patrol = 0 && m.y_patrol = 0 //create blip if none exists. 
{
    var loop_count = 0
    while loop_count < 5
    {
       
        
        var patrol_angle = random(360);
        var patrol_distance = random(m.patrol_range);
        //var patrol_angle = 200;
        //var patrol_distance = 1000;
               
        if instance_exists(m.creator) = false
        {
            m.creator = m;
        }
        
        if m.creator.x >= room_width  || m.creator.x <= 0 || m.creator.y >= room_height  || m.creator.y <= 0
        {
            m.creator = m;
        }
        
        m.x_patrol = m.creator.x + lengthdir_x(patrol_distance,patrol_angle);
        m.y_patrol = m.creator.y + lengthdir_y(patrol_distance,patrol_angle);
        
        if m.x_patrol >= room_width  || m.x_patrol <= 0  || m.y_patrol >= room_height  || m.y_patrol <= 0 
        {
            loop_count += 1;
        }
        else
        {
            loop_count = 5;
        }
        
    }

//m.x_patrol = random(room_width);
//m.y_patrol = random(room_height);
}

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
    //if m.speed < warp
    //{
    m.up = true;
    //}
}
    
if d_tar < m.stop_distance //if close enough, stop, state = ready.
{
m.up = false;
m.state = "ready";
}

/*
tar = find_enemy(m,m.enemy); //look for enemy.

if tar != -1 //if enemy found, state = attacking.
{
m.state = "attacking"
m.tar = tar;
}
*/

if ai_check_follow(m) = true
{
m.state = "following";
} 


if ai_check_pickup(m) = true
{
m.state = "picking_up";
} 

/*
with m
{
if hp < 0.5 * t_hp
m.state = "escaping";
}
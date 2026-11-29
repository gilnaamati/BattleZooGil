//input = attacking. output = attacking, escaping, ready.

var min_attack_angle = 10;
var shooting_range_factor = 2;


var m = argument0 //define variables

if instance_exists(m.tar)
{
    var tar = m.tar;
    
    var a_tar = point_direction(m.x,m.y,tar.x,tar.y);
    var a_t_tar = compare_angles(m.image_angle,a_tar) ;
    var d_tar = point_distance(m.x,m.y,tar.x,tar.y);
    var enemy_destroyed = false;
    var warp = m.max_speed;
    
    reset_controls(m);
    
    if abs(a_t_tar) < 5 //if pointed in right direction, accelerate.
    {
        //if m.speed < warp // only if less than warp;
        //{
        m.up = true;
        //}
    }
        
    if d_tar < m.stop_distance //if close enough, stop accelerating.
    {
    m.up = false;
    }
    
    if d_tar < m.stop_distance/2 //if too close, reverse accelerate. 
    {
    m.down = true;
    }
    else
    {
    m.down = false;
    }
    
    if a_t_tar > 0 + m.t_accel_speed/3 //turn to face target
    {
    m.left = true;
    }
    else if a_t_tar < 0 - m.t_accel_speed/3
    {
    m.right = true;
    }
    
    if d_tar < m.stop_distance * shooting_range_factor && a_t_tar < min_attack_angle //if in shooting range, and in right angle, shoot. 
    {
    m.shoot = true;
    }
    else 
    {
    m.shoot = false;
    }
    
    if d_tar > m.radar_range
    {
    m.state = "ready"
    }
    
    if tar.hp <= 0
    {
    m.state = "ready"
    }
    
    if tar.team = m.team
    {
    m.state = "ready";
    }

}
else
{
m.state = "ready";
}


if ai_check_pickup(m) = true
{   
    if m.shoot = false
    {
        m.state = "picking_up";
    }
} 
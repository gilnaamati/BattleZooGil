m = argument0
with m
{

    if (up)
    {
    speed += accel_speed;
    direction = image_angle;
    }
    
    if (down)
    {
    speed -= accel_speed;
    direction = image_angle;
    }
    
    if (left)
    {
    t_speed += t_accel_speed
        if t_speed > 0
        {
        t_speed += t_speed * 0.5;
        }
    }
    
    if (right)
    {
    t_speed -= t_accel_speed
        if t_speed < 0
        {
        t_speed += t_speed * 0.5;
        }
    }

}
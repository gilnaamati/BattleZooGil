
var m = argument0;
grid = global.bullet_grid
with m
{
   bullet_object = obj_u_bullet_01;
   var bullet_type = string(ds_vlookup(grid,"name",bullet_name,"type"));
   if bullet_type = "bullet" {bullet_object = obj_u_bullet_01}
   if bullet_type = "laser"  {bullet_object = obj_laser}
   if bullet_type = "bomb" {bullet_object = obj_missile};
    if bullet_type = "missile" {bullet_object = obj_missile};

    var bullet = instance_create(x,y,bullet_object);
    
    if name != "turret"
    {
        if pilot = "player"
        {
            team = my_pilot.team;
        }
    }  
    bullet.team = team;
        
    bullet.direction = image_angle //+ (-3 + random(6));
    bullet.image_xscale = 0.5;
    bullet.image_yscale = 0.5;
    bullet.source = self.id;
    //bullet.is_replay = false;
    get_vars_bullet(bullet,bullet_name);
    if speed > 0
    {
        bullet.speed += speed;
    }
    if global.replay = false
    {
        //create_replay_data(bullet);
    }
    //queue_sound(bullet,"shoot",1);
    
}